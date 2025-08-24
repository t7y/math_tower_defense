export class GameEngine {
    constructor(canvas, audioSystem = null) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.audioSystem = audioSystem;
        
        // Ensure canvas has proper dimensions
        this.canvas.width = 800;
        this.canvas.height = 600;
        this.gameState = 'waiting'; // waiting, playing, paused, gameOver
        
        // Game entities
        this.towers = [];
        this.enemies = [];
        this.projectiles = [];
        this.particles = [];
        
        // Game stats
        this.lives = 20;
        this.gold = 100;
        this.wave = 1;
        this.score = 0;
        
        // Wave management
        this.enemiesSpawned = 0;
        this.enemiesKilled = 0;
        this.waveEnemies = 10;
        this.spawnTimer = 0;
        this.spawnInterval = 60; // frames between spawns
        
        // Auto-wave countdown
        this.autoWaveCountdown = 10;
        this.countdownTimer = null;
        this.isCountingDown = false;
        
        // Game loop
        this.lastTime = 0;
        this.animationId = null;
        
        // Path for enemies
        this.path = [
            { x: 0, y: 300 },
            { x: 200, y: 300 },
            { x: 200, y: 200 },
            { x: 400, y: 200 },
            { x: 400, y: 400 },
            { x: 600, y: 400 },
            { x: 600, y: 300 },
            { x: 800, y: 300 }
        ];
        
        // Tower placement grid
        this.gridSize = 40;
        this.placementGrid = this.createPlacementGrid();
        
        // Input handling
        this.selectedTowerType = null;
        this.mousePos = { x: 0, y: 0 };
        
        this.initializeEventListeners();
        
        // Initial render to show the game board
        this.render();
        this.updateUI();
        
        // Start countdown for first wave
        this.startWaveCountdown();
    }

    createPlacementGrid() {
        const grid = [];
        const cols = Math.floor(this.canvas.width / this.gridSize);
        const rows = Math.floor(this.canvas.height / this.gridSize);
        
        for (let y = 0; y < rows; y++) {
            grid[y] = [];
            for (let x = 0; x < cols; x++) {
                // Check if this position is on the path
                const centerX = x * this.gridSize + this.gridSize / 2;
                const centerY = y * this.gridSize + this.gridSize / 2;
                const onPath = this.isOnPath(centerX, centerY);
                
                grid[y][x] = {
                    occupied: onPath,
                    isPath: onPath
                };
            }
        }
        return grid;
    }

    isOnPath(x, y) {
        const pathWidth = 60;
        
        for (let i = 0; i < this.path.length - 1; i++) {
            const start = this.path[i];
            const end = this.path[i + 1];
            
            // Check if point is near path segment
            const dist = this.pointToLineDistance(x, y, start.x, start.y, end.x, end.y);
            if (dist < pathWidth / 2) {
                return true;
            }
        }
        return false;
    }

    pointToLineDistance(px, py, x1, y1, x2, y2) {
        const A = px - x1;
        const B = py - y1;
        const C = x2 - x1;
        const D = y2 - y1;
        
        const dot = A * C + B * D;
        const lenSq = C * C + D * D;
        
        if (lenSq === 0) return Math.sqrt(A * A + B * B);
        
        const param = dot / lenSq;
        let xx, yy;
        
        if (param < 0) {
            xx = x1;
            yy = y1;
        } else if (param > 1) {
            xx = x2;
            yy = y2;
        } else {
            xx = x1 + param * C;
            yy = y1 + param * D;
        }
        
        const dx = px - xx;
        const dy = py - yy;
        return Math.sqrt(dx * dx + dy * dy);
    }

    initializeEventListeners() {
        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            this.mousePos = {
                x: e.clientX - rect.left,
                y: e.clientY - rect.top
            };
            
            // Re-render to show placement grid when tower is selected
            if (this.selectedTowerType) {
                this.render();
            }
        });

        this.canvas.addEventListener('click', (e) => {
            if (this.selectedTowerType) {
                this.placeTower(this.mousePos.x, this.mousePos.y);
                // Render immediately to show the new tower
                this.render();
            }
        });

        // Tower selection buttons
        document.querySelectorAll('.tower-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.selectedTowerType = e.target.dataset.tower;
                document.querySelectorAll('.tower-btn').forEach(b => b.classList.remove('selected'));
                e.target.classList.add('selected');
                // Re-render to show placement preview
                this.render();
            });
        });

        // Game control buttons
        document.getElementById('start-wave').addEventListener('click', () => this.forceStartWave());
        document.getElementById('pause-game').addEventListener('click', () => this.togglePause());
    }

    placeTower(x, y) {
        const gridX = Math.floor(x / this.gridSize);
        const gridY = Math.floor(y / this.gridSize);
        
        if (gridX < 0 || gridX >= this.placementGrid[0].length || 
            gridY < 0 || gridY >= this.placementGrid.length) {
            return;
        }
        
        const cell = this.placementGrid[gridY][gridX];
        if (cell.occupied) return;
        
        const towerCost = this.getTowerCost(this.selectedTowerType);
        if (this.gold < towerCost) return;
        
        const tower = this.createTower(
            gridX * this.gridSize + this.gridSize / 2,
            gridY * this.gridSize + this.gridSize / 2,
            this.selectedTowerType
        );
        
        this.towers.push(tower);
        this.gold -= towerCost;
        cell.occupied = true;
        
        if (this.audioSystem) this.audioSystem.playSound('towerPlace');
        
        this.updateUI();
        this.selectedTowerType = null;
        document.querySelectorAll('.tower-btn').forEach(b => b.classList.remove('selected'));
        // Re-render after placing tower to remove placement preview
        this.render();
    }

    getTowerCost(type) {
        const costs = {
            basic: 20,
            ice: 40,
            fire: 60
        };
        return costs[type] || 20;
    }

    createTower(x, y, type) {
        const towers = {
            basic: {
                x, y, type,
                range: 80,
                damage: 10,
                fireRate: 30,
                lastShot: 0,
                color: '#8B4513'
            },
            ice: {
                x, y, type,
                range: 70,
                damage: 8,
                fireRate: 20,
                lastShot: 0,
                slowEffect: 0.5,
                color: '#87CEEB'
            },
            fire: {
                x, y, type,
                range: 90,
                damage: 15,
                fireRate: 40,
                lastShot: 0,
                splashRadius: 30,
                color: '#FF4500'
            }
        };
        return towers[type];
    }

    startWaveCountdown() {
        if (this.gameState !== 'waiting' || this.isCountingDown) return;
        
        this.isCountingDown = true;
        this.autoWaveCountdown = 10;
        this.updateCountdownDisplay();
        
        this.countdownTimer = setInterval(() => {
            this.autoWaveCountdown--;
            this.updateCountdownDisplay();
            
            // Play countdown sound effects
            if (this.audioSystem) {
                if (this.autoWaveCountdown <= 3 && this.autoWaveCountdown > 0) {
                    // Dramatic final countdown
                    this.audioSystem.playSound('countdownFinal');
                } else if (this.autoWaveCountdown <= 5 && this.autoWaveCountdown > 3) {
                    // Warning countdown
                    this.audioSystem.playSound('countdownDramatic');
                } else if (this.autoWaveCountdown > 5) {
                    // Normal countdown
                    this.audioSystem.playSound('countdownTick');
                }
                
                if (this.autoWaveCountdown === 0) {
                    // Wave start sound
                    this.audioSystem.playSound('waveStart');
                }
            }
            
            if (this.autoWaveCountdown <= 0) {
                this.startWave();
            }
        }, 1000);
    }

    updateCountdownDisplay() {
        const startButton = document.getElementById('start-wave');
        if (this.autoWaveCountdown > 0) {
            startButton.textContent = `Wave ${this.wave} starts in ${this.autoWaveCountdown}...`;
            startButton.style.background = this.getCountdownColor(this.autoWaveCountdown);
            
            // Add pulsing effect for final countdown
            if (this.autoWaveCountdown <= 3) {
                startButton.style.transform = 'scale(1.1)';
                startButton.style.boxShadow = '0 0 20px rgba(255,0,0,0.5)';
                setTimeout(() => {
                    startButton.style.transform = 'scale(1)';
                    startButton.style.boxShadow = 'none';
                }, 200);
            }
        } else {
            startButton.textContent = 'WAVE STARTING!';
            startButton.style.background = '#ff0000';
        }
        
        // Force re-render to show countdown effects
        if (this.isCountingDown) {
            this.render();
        }
    }

    getCountdownColor(countdown) {
        if (countdown > 7) return 'linear-gradient(135deg, #667eea, #764ba2)'; // Normal blue
        if (countdown > 5) return 'linear-gradient(135deg, #f093fb, #f5576c)'; // Pink/red
        if (countdown > 3) return 'linear-gradient(135deg, #ffecd2, #fcb69f)'; // Orange
        return 'linear-gradient(135deg, #ff0000, #cc0000)'; // Dramatic red
    }

    forceStartWave() {
        // Allow manual wave start, canceling countdown
        if (this.isCountingDown) {
            clearInterval(this.countdownTimer);
            this.isCountingDown = false;
        }
        this.startWave();
    }

    startWave() {
        if (this.gameState !== 'waiting') return;
        
        // Clear countdown
        if (this.countdownTimer) {
            clearInterval(this.countdownTimer);
            this.countdownTimer = null;
            this.isCountingDown = false;
        }
        
        if (this.audioSystem) this.audioSystem.playSound('waveStart');
        
        this.gameState = 'playing';
        this.enemiesSpawned = 0;
        this.enemiesKilled = 0;
        this.waveEnemies = Math.floor(10 + this.wave * 2.5);
        this.spawnTimer = 0;
        
        // Reset button appearance
        const startButton = document.getElementById('start-wave');
        startButton.textContent = `Wave ${this.wave} In Progress...`;
        startButton.style.background = 'linear-gradient(135deg, #28a745, #20c997)';
        startButton.disabled = true;
        
        if (!this.animationId) {
            this.gameLoop();
        }
    }

    togglePause() {
        if (this.gameState === 'playing') {
            this.gameState = 'paused';
            document.getElementById('pause-game').textContent = 'Resume';
        } else if (this.gameState === 'paused') {
            this.gameState = 'playing';
            document.getElementById('pause-game').textContent = 'Pause';
            this.gameLoop();
        }
    }

    gameLoop(timestamp = 0) {
        if (this.gameState === 'paused' || this.gameState === 'gameOver') {
            this.animationId = null;
            return;
        }

        this.update();
        this.render();
        
        if (this.gameState === 'playing') {
            this.animationId = requestAnimationFrame((t) => this.gameLoop(t));
        } else {
            this.animationId = null;
        }
    }

    update() {
        if (this.gameState !== 'playing') return;
        
        // Spawn enemies
        if (this.enemiesSpawned < this.waveEnemies) {
            this.spawnTimer++;
            if (this.spawnTimer >= this.spawnInterval) {
                this.spawnEnemy();
                this.spawnTimer = 0;
            }
        }
        
        // Update enemies
        this.enemies.forEach((enemy, index) => {
            this.updateEnemy(enemy);
            if (enemy.reachedEnd) {
                this.lives--;
                this.enemies.splice(index, 1);
                if (this.audioSystem) this.audioSystem.playSound('enemyReachEnd');
                this.updateUI();
                
                if (this.lives <= 0) {
                    this.gameOver();
                }
            }
        });
        
        // Update towers
        this.towers.forEach(tower => {
            tower.lastShot++;
            const target = this.findTarget(tower);
            if (target && tower.lastShot >= tower.fireRate) {
                this.fireTower(tower, target);
                tower.lastShot = 0;
            }
        });
        
        // Update projectiles
        this.projectiles.forEach((projectile, index) => {
            this.updateProjectile(projectile);
            if (projectile.remove) {
                this.projectiles.splice(index, 1);
            }
        });
        
        // Check wave completion
        if (this.enemies.length === 0 && this.enemiesSpawned >= this.waveEnemies) {
            this.completeWave();
        }
    }

    spawnEnemy() {
        const enemyTypes = {
            basic: { hp: 20 + this.wave * 5, speed: 1, reward: 10, color: '#FF6B6B' },
            fast: { hp: 15 + this.wave * 3, speed: 1.5, reward: 15, color: '#4ECDC4' },
            strong: { hp: 40 + this.wave * 8, speed: 0.7, reward: 25, color: '#45B7D1' }
        };
        
        let type = 'basic';
        const rand = Math.random();
        if (this.wave > 2 && rand < 0.3) type = 'fast';
        if (this.wave > 4 && rand < 0.2) type = 'strong';
        
        const enemy = {
            ...enemyTypes[type],
            maxHp: enemyTypes[type].hp,
            x: this.path[0].x,
            y: this.path[0].y,
            pathIndex: 0,
            slowEffect: 1,
            slowDuration: 0
        };
        
        // Add shield to rare enemies (5% chance after wave 3)
        if (this.wave > 3 && Math.random() < 0.05) {
            enemy.shield = Math.floor(enemy.hp * 0.5); // Shield absorbs 50% of max HP
            enemy.maxShield = enemy.shield;
            enemy.reward = Math.floor(enemy.reward * 1.5); // Extra reward for shielded enemies
        }
        
        this.enemies.push(enemy);
        this.enemiesSpawned++;
    }

    updateEnemy(enemy) {
        // Handle slow effect
        if (enemy.slowDuration > 0) {
            enemy.slowDuration--;
            if (enemy.slowDuration <= 0) {
                enemy.slowEffect = 1;
            }
        }
        
        const currentSpeed = enemy.speed * enemy.slowEffect;
        const currentTarget = this.path[enemy.pathIndex + 1];
        
        if (!currentTarget) {
            enemy.reachedEnd = true;
            return;
        }
        
        const dx = currentTarget.x - enemy.x;
        const dy = currentTarget.y - enemy.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < currentSpeed) {
            enemy.pathIndex++;
            if (enemy.pathIndex >= this.path.length - 1) {
                enemy.reachedEnd = true;
            }
        } else {
            enemy.x += (dx / distance) * currentSpeed;
            enemy.y += (dy / distance) * currentSpeed;
        }
    }

    findTarget(tower) {
        let closest = null;
        let closestDist = tower.range;
        
        this.enemies.forEach(enemy => {
            const dist = Math.sqrt(
                (enemy.x - tower.x) ** 2 + 
                (enemy.y - tower.y) ** 2
            );
            
            if (dist <= closestDist) {
                closest = enemy;
                closestDist = dist;
            }
        });
        
        return closest;
    }

    fireTower(tower, target) {
        const projectile = {
            x: tower.x,
            y: tower.y,
            targetX: target.x,
            targetY: target.y,
            speed: 5,
            damage: tower.damage,
            tower: tower,
            target: target
        };
        
        this.projectiles.push(projectile);
        
        // Play tower-specific shooting sound
        if (this.audioSystem) {
            const soundMap = {
                basic: 'basicShoot',
                ice: 'iceShoot',
                fire: 'fireShoot'
            };
            this.audioSystem.playSound(soundMap[tower.type] || 'basicShoot');
        }
    }

    updateProjectile(projectile) {
        const dx = projectile.targetX - projectile.x;
        const dy = projectile.targetY - projectile.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < projectile.speed) {
            // Hit target
            this.hitEnemy(projectile.target, projectile.damage, projectile.tower);
            projectile.remove = true;
        } else {
            projectile.x += (dx / distance) * projectile.speed;
            projectile.y += (dy / distance) * projectile.speed;
        }
    }

    hitEnemy(enemy, damage, tower) {
        // Handle shield damage first
        if (enemy.shield && enemy.shield > 0) {
            const shieldDamage = Math.min(damage, enemy.shield);
            enemy.shield -= shieldDamage;
            damage -= shieldDamage;
            
            // Shield break sound when shield is depleted
            if (enemy.shield <= 0 && this.audioSystem) {
                this.audioSystem.playSound('achievement'); // Repurpose as shield break sound
            }
        }
        
        // Apply remaining damage to HP
        if (damage > 0) {
            enemy.hp -= damage;
        }
        
        if (this.audioSystem) this.audioSystem.playSound('enemyHit');
        
        // Apply tower effects
        if (tower.type === 'ice') {
            enemy.slowEffect = tower.slowEffect;
            enemy.slowDuration = 60;
        }
        
        if (enemy.hp <= 0) {
            this.killEnemy(enemy, tower);
        }
    }

    killEnemy(enemy, tower) {
        this.gold += enemy.reward;
        this.score += enemy.reward * 10;
        this.enemiesKilled++;
        
        if (this.audioSystem) {
            this.audioSystem.playSound('enemyKill');
            this.audioSystem.playSound('goldEarn');
        }
        
        // Handle splash damage
        if (tower.type === 'fire') {
            this.enemies.forEach(other => {
                if (other !== enemy) {
                    const dist = Math.sqrt(
                        (other.x - enemy.x) ** 2 + 
                        (other.y - enemy.y) ** 2
                    );
                    if (dist <= tower.splashRadius) {
                        other.hp -= Math.floor(damage / 2);
                        if (other.hp <= 0) {
                            this.killEnemy(other, tower);
                        }
                    }
                }
            });
        }
        
        const index = this.enemies.indexOf(enemy);
        if (index > -1) {
            this.enemies.splice(index, 1);
        }
        
        this.updateUI();
    }

    completeWave() {
        this.gameState = 'waiting';
        this.wave++;
        this.gold += 50; // Wave completion bonus
        
        if (this.audioSystem) {
            this.audioSystem.playSound('waveComplete');
            this.audioSystem.playSound('goldEarn');
        }
        
        // Reset button appearance
        const startButton = document.getElementById('start-wave');
        startButton.disabled = false;
        startButton.style.background = 'linear-gradient(135deg, #667eea, #764ba2)';
        startButton.style.transform = 'scale(1)';
        startButton.style.boxShadow = 'none';
        
        this.updateUI();
        
        // Trigger bonus question every few waves
        if (this.wave % 3 === 0) {
            document.dispatchEvent(new CustomEvent('showBonus', {
                detail: { wave: this.wave }
            }));
        } else {
            // Start countdown for next wave immediately if no bonus
            setTimeout(() => {
                this.startWaveCountdown();
            }, 2000); // 2 second pause before countdown
        }
    }

    gameOver() {
        this.gameState = 'gameOver';
        
        if (this.audioSystem) {
            if (this.wave >= 15) {
                this.audioSystem.playSound('gameWin');
            } else {
                this.audioSystem.playSound('gameOver');
            }
        }
        
        document.dispatchEvent(new CustomEvent('gameOver', {
            detail: { 
                wave: this.wave, 
                score: this.score,
                enemiesKilled: this.enemiesKilled
            }
        }));
    }

    updateUI() {
        document.getElementById('lives').textContent = this.lives;
        document.getElementById('gold').textContent = this.gold;
        document.getElementById('wave').textContent = this.wave;
    }

    render() {
        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Draw gradient background
        const gradient = this.ctx.createLinearGradient(0, 0, 0, this.canvas.height);
        gradient.addColorStop(0, '#98FB98');
        gradient.addColorStop(0.5, '#90EE90');
        gradient.addColorStop(1, '#7CFC00');
        
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Add some grass texture
        this.drawGrassTexture();
        
        // Draw path
        this.drawPath();
        
        // Draw placement grid (if tower selected)
        if (this.selectedTowerType) {
            this.drawPlacementGrid();
        }
        
        // Draw towers
        this.towers.forEach(tower => this.drawTower(tower));
        
        // Draw enemies
        this.enemies.forEach(enemy => this.drawEnemy(enemy));
        
        // Draw projectiles
        this.projectiles.forEach(projectile => this.drawProjectile(projectile));
        
        // Draw tower preview when placing
        if (this.selectedTowerType) {
            this.drawTowerPreview();
        }
        
        // Draw countdown overlay
        if (this.isCountingDown) {
            this.drawCountdownOverlay();
        }
    }

    drawGrassTexture() {
        // Add subtle grass texture with random dots
        this.ctx.fillStyle = 'rgba(34, 139, 34, 0.1)';
        
        for (let i = 0; i < 200; i++) {
            const x = Math.random() * this.canvas.width;
            const y = Math.random() * this.canvas.height;
            
            this.ctx.beginPath();
            this.ctx.arc(x, y, Math.random() * 2, 0, Math.PI * 2);
            this.ctx.fill();
        }
    }

    drawPath() {
        // Draw path background (darker)
        this.ctx.strokeStyle = '#8B7355';
        this.ctx.lineWidth = 66;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        
        this.ctx.beginPath();
        this.ctx.moveTo(this.path[0].x, this.path[0].y);
        
        for (let i = 1; i < this.path.length; i++) {
            this.ctx.lineTo(this.path[i].x, this.path[i].y);
        }
        
        this.ctx.stroke();
        
        // Draw main path
        this.ctx.strokeStyle = '#DEB887';
        this.ctx.lineWidth = 54;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        
        this.ctx.beginPath();
        this.ctx.moveTo(this.path[0].x, this.path[0].y);
        
        for (let i = 1; i < this.path.length; i++) {
            this.ctx.lineTo(this.path[i].x, this.path[i].y);
        }
        
        this.ctx.stroke();
        
        // Draw path center line
        this.ctx.strokeStyle = '#F5DEB3';
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([10, 10]);
        
        this.ctx.beginPath();
        this.ctx.moveTo(this.path[0].x, this.path[0].y);
        
        for (let i = 1; i < this.path.length; i++) {
            this.ctx.lineTo(this.path[i].x, this.path[i].y);
        }
        
        this.ctx.stroke();
        this.ctx.setLineDash([]); // Reset line dash
        
        // Draw path arrows to show direction
        this.drawPathArrows();
    }

    drawPathArrows() {
        this.ctx.fillStyle = '#CD853F';
        
        for (let i = 0; i < this.path.length - 1; i++) {
            const start = this.path[i];
            const end = this.path[i + 1];
            
            // Calculate midpoint
            const midX = (start.x + end.x) / 2;
            const midY = (start.y + end.y) / 2;
            
            // Calculate angle
            const angle = Math.atan2(end.y - start.y, end.x - start.x);
            
            // Draw arrow
            this.ctx.save();
            this.ctx.translate(midX, midY);
            this.ctx.rotate(angle);
            
            // Arrow shape
            this.ctx.beginPath();
            this.ctx.moveTo(0, 0);
            this.ctx.lineTo(-15, -8);
            this.ctx.lineTo(-10, 0);
            this.ctx.lineTo(-15, 8);
            this.ctx.closePath();
            this.ctx.fill();
            
            this.ctx.restore();
        }
    }

    drawPlacementGrid() {
        const gridX = Math.floor(this.mousePos.x / this.gridSize);
        const gridY = Math.floor(this.mousePos.y / this.gridSize);
        
        if (gridX >= 0 && gridX < this.placementGrid[0].length && 
            gridY >= 0 && gridY < this.placementGrid.length) {
            
            const cell = this.placementGrid[gridY][gridX];
            const x = gridX * this.gridSize;
            const y = gridY * this.gridSize;
            
            this.ctx.fillStyle = cell.occupied ? 'rgba(255,0,0,0.3)' : 'rgba(0,255,0,0.3)';
            this.ctx.fillRect(x, y, this.gridSize, this.gridSize);
            
            this.ctx.strokeStyle = '#000';
            this.ctx.lineWidth = 1;
            this.ctx.strokeRect(x, y, this.gridSize, this.gridSize);
        }
    }

    drawTower(tower) {
        // Tower shadow
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
        this.ctx.beginPath();
        this.ctx.ellipse(tower.x + 2, tower.y + 2, 16, 12, 0, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Tower base
        this.ctx.fillStyle = tower.color;
        this.ctx.beginPath();
        this.ctx.arc(tower.x, tower.y, 15, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Tower highlight
        const gradient = this.ctx.createRadialGradient(
            tower.x - 5, tower.y - 5, 0,
            tower.x, tower.y, 15
        );
        
        if (tower.type === 'basic') {
            gradient.addColorStop(0, '#D2B48C');
            gradient.addColorStop(1, '#8B4513');
        } else if (tower.type === 'ice') {
            gradient.addColorStop(0, '#E0F6FF');
            gradient.addColorStop(1, '#87CEEB');
        } else if (tower.type === 'fire') {
            gradient.addColorStop(0, '#FFB347');
            gradient.addColorStop(1, '#FF4500');
        }
        
        this.ctx.fillStyle = gradient;
        this.ctx.beginPath();
        this.ctx.arc(tower.x, tower.y, 15, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Tower center
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        this.ctx.beginPath();
        this.ctx.arc(tower.x, tower.y, 8, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Tower type indicator
        this.ctx.fillStyle = '#000';
        this.ctx.font = '12px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        
        let symbol = '🗼';
        if (tower.type === 'ice') symbol = '❄️';
        if (tower.type === 'fire') symbol = '🔥';
        
        this.ctx.fillText(symbol, tower.x, tower.y);
        
        // Tower range (show for all towers when any tower type is selected for placement)
        if (this.selectedTowerType) {
            this.ctx.strokeStyle = 'rgba(255,255,255,0.3)';
            this.ctx.lineWidth = 2;
            this.ctx.setLineDash([5, 5]);
            this.ctx.beginPath();
            this.ctx.arc(tower.x, tower.y, tower.range, 0, Math.PI * 2);
            this.ctx.stroke();
            this.ctx.setLineDash([]);
        }
    }

    drawEnemy(enemy) {
        // Health bar
        const barWidth = 30;
        const barHeight = 6;
        const barX = enemy.x - barWidth / 2;
        let barY = enemy.y - 35;
        
        // Shield bar (if enemy has shields)
        if (enemy.maxShield && enemy.maxShield > 0) {
            // Shield bar background
            this.ctx.fillStyle = '#000';
            this.ctx.fillRect(barX, barY, barWidth, barHeight);
            
            // Shield bar fill
            this.ctx.fillStyle = '#00BFFF';
            const shieldPercent = enemy.shield / enemy.maxShield;
            this.ctx.fillRect(barX, barY, barWidth * shieldPercent, barHeight);
            
            barY += barHeight + 2; // Move health bar down
        }
        
        // Health bar background
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(barX, barY, barWidth, barHeight);
        
        // Health bar fill
        this.ctx.fillStyle = '#00FF00';
        const healthPercent = enemy.hp / enemy.maxHp;
        this.ctx.fillRect(barX, barY, barWidth * healthPercent, barHeight);
        
        // Draw lava chicken
        this.drawLavaChicken(enemy);
        
        // Shield effect for shielded enemies
        if (enemy.shield && enemy.shield > 0) {
            this.drawShield(enemy);
        }
        
        // Slow effect indicator
        if (enemy.slowEffect < 1) {
            this.ctx.strokeStyle = '#87CEEB';
            this.ctx.lineWidth = 4;
            this.ctx.setLineDash([4, 4]);
            this.ctx.beginPath();
            this.ctx.arc(enemy.x, enemy.y, 18, 0, Math.PI * 2);
            this.ctx.stroke();
            this.ctx.setLineDash([]);
        }
    }

    drawLavaChicken(enemy) {
        const x = enemy.x;
        const y = enemy.y;
        
        // Body (oval shaped)
        this.ctx.fillStyle = enemy.color;
        this.ctx.beginPath();
        this.ctx.ellipse(x, y + 2, 14, 10, 0, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Lava glow effect
        const glowGradient = this.ctx.createRadialGradient(x, y, 0, x, y, 20);
        glowGradient.addColorStop(0, 'rgba(255, 100, 0, 0.8)');
        glowGradient.addColorStop(0.5, 'rgba(255, 50, 0, 0.4)');
        glowGradient.addColorStop(1, 'rgba(255, 0, 0, 0.1)');
        
        this.ctx.fillStyle = glowGradient;
        this.ctx.beginPath();
        this.ctx.ellipse(x, y + 2, 14, 10, 0, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Head
        this.ctx.fillStyle = '#FF4500';
        this.ctx.beginPath();
        this.ctx.arc(x, y - 8, 8, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Beak
        this.ctx.fillStyle = '#FFD700';
        this.ctx.beginPath();
        this.ctx.moveTo(x + 6, y - 8);
        this.ctx.lineTo(x + 12, y - 6);
        this.ctx.lineTo(x + 8, y - 4);
        this.ctx.closePath();
        this.ctx.fill();
        
        // Eyes
        this.ctx.fillStyle = '#000';
        this.ctx.beginPath();
        this.ctx.arc(x - 3, y - 10, 2, 0, Math.PI * 2);
        this.ctx.arc(x + 1, y - 10, 2, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Eye glow (evil red eyes)
        this.ctx.fillStyle = '#FF0000';
        this.ctx.beginPath();
        this.ctx.arc(x - 3, y - 10, 1, 0, Math.PI * 2);
        this.ctx.arc(x + 1, y - 10, 1, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Comb/crest
        this.ctx.fillStyle = '#DC143C';
        this.ctx.beginPath();
        this.ctx.moveTo(x - 4, y - 14);
        this.ctx.lineTo(x - 2, y - 18);
        this.ctx.lineTo(x, y - 16);
        this.ctx.lineTo(x + 2, y - 18);
        this.ctx.lineTo(x + 4, y - 14);
        this.ctx.lineTo(x, y - 12);
        this.ctx.closePath();
        this.ctx.fill();
        
        // Tail feathers
        this.ctx.fillStyle = '#FF6347';
        this.ctx.beginPath();
        this.ctx.ellipse(x - 12, y + 4, 6, 3, -0.5, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Lava drips
        const time = Date.now() / 1000;
        for (let i = 0; i < 3; i++) {
            const dripX = x + (i - 1) * 6;
            const dripY = y + 12 + Math.sin(time * 3 + i) * 2;
            
            this.ctx.fillStyle = '#FF4500';
            this.ctx.beginPath();
            this.ctx.arc(dripX, dripY, 2, 0, Math.PI * 2);
            this.ctx.fill();
        }
        
        // Legs
        this.ctx.strokeStyle = '#FF8C00';
        this.ctx.lineWidth = 3;
        this.ctx.lineCap = 'round';
        
        // Left leg
        this.ctx.beginPath();
        this.ctx.moveTo(x - 6, y + 10);
        this.ctx.lineTo(x - 8, y + 16);
        this.ctx.stroke();
        
        // Right leg
        this.ctx.beginPath();
        this.ctx.moveTo(x + 6, y + 10);
        this.ctx.lineTo(x + 8, y + 16);
        this.ctx.stroke();
        
        // Feet (claws)
        this.ctx.fillStyle = '#FFD700';
        this.ctx.beginPath();
        this.ctx.ellipse(x - 8, y + 16, 3, 2, 0, 0, Math.PI * 2);
        this.ctx.ellipse(x + 8, y + 16, 3, 2, 0, 0, Math.PI * 2);
        this.ctx.fill();
    }

    drawShield(enemy) {
        const x = enemy.x;
        const y = enemy.y;
        const time = Date.now() / 1000;
        
        // Shield outer ring with pulsing effect
        const pulseScale = 1 + Math.sin(time * 4) * 0.1;
        this.ctx.strokeStyle = '#00BFFF';
        this.ctx.lineWidth = 3;
        this.ctx.setLineDash([]);
        this.ctx.globalAlpha = 0.8;
        
        this.ctx.beginPath();
        this.ctx.arc(x, y, 20 * pulseScale, 0, Math.PI * 2);
        this.ctx.stroke();
        
        // Shield inner glow
        const shieldGradient = this.ctx.createRadialGradient(x, y, 0, x, y, 25);
        shieldGradient.addColorStop(0, 'rgba(0, 191, 255, 0.3)');
        shieldGradient.addColorStop(0.7, 'rgba(0, 191, 255, 0.1)');
        shieldGradient.addColorStop(1, 'rgba(0, 191, 255, 0)');
        
        this.ctx.fillStyle = shieldGradient;
        this.ctx.beginPath();
        this.ctx.arc(x, y, 22, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Shield hexagon pattern
        this.ctx.strokeStyle = '#87CEEB';
        this.ctx.lineWidth = 1;
        this.ctx.globalAlpha = 0.6;
        
        for (let i = 0; i < 6; i++) {
            const angle = (i * Math.PI) / 3 + time;
            const hexX = x + Math.cos(angle) * 15;
            const hexY = y + Math.sin(angle) * 15;
            
            this.ctx.beginPath();
            for (let j = 0; j < 6; j++) {
                const hexAngle = (j * Math.PI) / 3;
                const hx = hexX + Math.cos(hexAngle) * 3;
                const hy = hexY + Math.sin(hexAngle) * 3;
                
                if (j === 0) {
                    this.ctx.moveTo(hx, hy);
                } else {
                    this.ctx.lineTo(hx, hy);
                }
            }
            this.ctx.closePath();
            this.ctx.stroke();
        }
        
        this.ctx.globalAlpha = 1;
    }

    drawProjectile(projectile) {
        this.ctx.fillStyle = '#FFD700';
        this.ctx.beginPath();
        this.ctx.arc(projectile.x, projectile.y, 4, 0, Math.PI * 2);
        this.ctx.fill();
    }

    drawTowerPreview() {
        const gridX = Math.floor(this.mousePos.x / this.gridSize);
        const gridY = Math.floor(this.mousePos.y / this.gridSize);
        
        if (gridX < 0 || gridX >= this.placementGrid[0].length || 
            gridY < 0 || gridY >= this.placementGrid.length) {
            return;
        }
        
        const cell = this.placementGrid[gridY][gridX];
        const centerX = gridX * this.gridSize + this.gridSize / 2;
        const centerY = gridY * this.gridSize + this.gridSize / 2;
        
        // Check if player has enough gold
        const towerCost = this.getTowerCost(this.selectedTowerType);
        const hasEnoughGold = this.gold >= towerCost;
        const canPlace = !cell.occupied && hasEnoughGold;
        
        // Create preview tower data
        const previewTower = this.createTower(centerX, centerY, this.selectedTowerType);
        
        // Draw range circle
        this.ctx.strokeStyle = canPlace ? 'rgba(0,255,0,0.3)' : 'rgba(255,0,0,0.3)';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, previewTower.range, 0, Math.PI * 2);
        this.ctx.stroke();
        
        // Draw preview tower (semi-transparent)
        this.ctx.save();
        this.ctx.globalAlpha = canPlace ? 0.7 : 0.4;
        this.ctx.fillStyle = canPlace ? previewTower.color : '#ff0000';
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, 15, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.restore();
        
        // Draw cost indicator
        this.ctx.fillStyle = canPlace ? '#000' : '#ff0000';
        this.ctx.font = '12px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(`${towerCost}g`, centerX, centerY - 25);
    }

    drawCountdownOverlay() {
        if (this.autoWaveCountdown <= 0) return;
        
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        
        // Dramatic background overlay
        if (this.autoWaveCountdown <= 3) {
            this.ctx.save();
            this.ctx.fillStyle = `rgba(255, 0, 0, ${0.1 + (3 - this.autoWaveCountdown) * 0.1})`;
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            this.ctx.restore();
        }
        
        // Large countdown number
        this.ctx.save();
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        
        // Get dramatic styling based on countdown
        let fontSize, color, shadowBlur, shadowColor;
        if (this.autoWaveCountdown <= 3) {
            fontSize = 120 + (3 - this.autoWaveCountdown) * 20; // Bigger as it gets closer
            color = '#ff0000';
            shadowBlur = 20 + (3 - this.autoWaveCountdown) * 10;
            shadowColor = 'rgba(255, 0, 0, 0.8)';
        } else if (this.autoWaveCountdown <= 5) {
            fontSize = 80;
            color = '#ff8800';
            shadowBlur = 10;
            shadowColor = 'rgba(255, 136, 0, 0.6)';
        } else {
            fontSize = 60;
            color = '#0088ff';
            shadowBlur = 5;
            shadowColor = 'rgba(0, 136, 255, 0.4)';
        }
        
        this.ctx.font = `bold ${fontSize}px Arial`;
        this.ctx.fillStyle = color;
        this.ctx.shadowBlur = shadowBlur;
        this.ctx.shadowColor = shadowColor;
        
        // Pulsing effect for final countdown
        if (this.autoWaveCountdown <= 3) {
            const pulse = Math.sin(Date.now() / 100) * 0.2 + 1;
            this.ctx.save();
            this.ctx.translate(centerX, centerY - 50);
            this.ctx.scale(pulse, pulse);
            this.ctx.fillText(this.autoWaveCountdown.toString(), 0, 0);
            this.ctx.restore();
        } else {
            this.ctx.fillText(this.autoWaveCountdown.toString(), centerX, centerY - 50);
        }
        
        // Wave information
        this.ctx.font = 'bold 24px Arial';
        this.ctx.fillStyle = '#ffffff';
        this.ctx.shadowBlur = 5;
        this.ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
        this.ctx.fillText(`Wave ${this.wave} Starting`, centerX, centerY + 30);
        
        // Subtitle
        this.ctx.font = '16px Arial';
        this.ctx.fillStyle = '#cccccc';
        this.ctx.shadowBlur = 3;
        this.ctx.fillText('Click Start Wave to begin immediately', centerX, centerY + 60);
        
        this.ctx.restore();
    }
}