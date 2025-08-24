export class GameEngine3D {
    constructor(container, audioSystem = null) {
        console.log('GameEngine3D constructor called');
        console.log('Container:', container);
        console.log('THREE available:', typeof THREE !== 'undefined');
        
        this.container = container;
        this.audioSystem = audioSystem;
        
        // Three.js core components
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        
        // Game state
        this.gameState = 'waiting';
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
        this.spawnInterval = 60;
        
        // Auto-wave countdown
        this.autoWaveCountdown = 10;
        this.countdownTimer = null;
        this.isCountingDown = false;
        
        // 3D specific properties
        this.gridSize = 2; // 3D grid size
        this.boardSize = 20;
        this.placementGrid = [];
        this.selectedTowerType = null;
        this.mousePos = { x: 0, y: 0 };
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
        this.hoveredCell = null;
        this.previewTower = null;
        
        // 3D path for enemies (converted from 2D)
        this.path3D = [
            { x: -8, z: 0 },
            { x: -2, z: 0 },
            { x: -2, z: -4 },
            { x: 2, z: -4 },
            { x: 2, z: 4 },
            { x: 6, z: 4 },
            { x: 6, z: 0 },
            { x: 10, z: 0 }
        ];
        
        this.initialize();
    }

    initialize() {
        // Check if Three.js is available
        if (typeof THREE === 'undefined') {
            console.error('Three.js not loaded. Falling back to 2D mode.');
            this.fallbackTo2D();
            return;
        }
        
        try {
            this.setupThreeJS();
            this.create3DWorld();
            this.setupControls();
            this.setupEventListeners();
            this.updateUI();
            this.startWaveCountdown();
            this.animate();
        } catch (error) {
            console.error('3D initialization failed:', error);
            this.fallbackTo2D();
        }
    }

    fallbackTo2D() {
        console.log('Falling back to 2D canvas mode');
        // Import and use the original 2D game engine
        import('./GameEngine.js').then(({ GameEngine }) => {
            const canvas = document.getElementById('game-canvas');
            const gameEngine2D = new GameEngine(canvas, this.audioSystem);
            
            // Copy over the properties
            Object.setPrototypeOf(this, GameEngine.prototype);
            Object.assign(this, gameEngine2D);
            
            // Initialize the 2D version
            this.render();
            this.updateUI();
            this.startWaveCountdown();
        }).catch(err => {
            console.error('Failed to load 2D fallback:', err);
        });
    }

    setupThreeJS() {
        console.log('Setting up Three.js...');
        console.log('Container dimensions:', this.container.clientWidth, 'x', this.container.clientHeight);
        
        // Scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x87CEEB); // Sky blue
        console.log('Scene created:', this.scene);
        
        // Camera
        const aspect = this.container.clientWidth / this.container.clientHeight || 800 / 600;
        this.camera = new THREE.PerspectiveCamera(75, aspect, 0.1, 1000);
        this.camera.position.set(0, 15, 15);
        this.camera.lookAt(0, 0, 0);
        
        // Renderer
        const canvas = document.getElementById('game-canvas');
        console.log('Canvas element:', canvas);
        
        this.renderer = new THREE.WebGLRenderer({ 
            antialias: true,
            canvas: canvas
        });
        
        const width = this.container.clientWidth || 800;
        const height = this.container.clientHeight || 600;
        
        console.log('Setting renderer size:', width, 'x', height);
        this.renderer.setSize(width, height);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        
        // Lighting
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        this.scene.add(ambientLight);
        
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(10, 20, 5);
        directionalLight.castShadow = true;
        directionalLight.shadow.mapSize.width = 2048;
        directionalLight.shadow.mapSize.height = 2048;
        directionalLight.shadow.camera.near = 0.5;
        directionalLight.shadow.camera.far = 50;
        directionalLight.shadow.camera.left = -20;
        directionalLight.shadow.camera.right = 20;
        directionalLight.shadow.camera.top = 20;
        directionalLight.shadow.camera.bottom = -20;
        this.scene.add(directionalLight);
    }

    create3DWorld() {
        console.log('Creating 3D world...');
        
        // Add a simple test cube to verify rendering
        const testGeometry = new THREE.BoxGeometry(1, 1, 1);
        const testMaterial = new THREE.MeshLambertMaterial({ color: 0xff0000 });
        const testCube = new THREE.Mesh(testGeometry, testMaterial);
        testCube.position.set(0, 0.5, 0);
        testCube.castShadow = true;
        this.scene.add(testCube);
        
        this.createGameBoard();
        this.createPath();
        this.createPlacementGrid();
        
        console.log('3D world created with', this.scene.children.length, 'objects');
    }

    createGameBoard() {
        // Main game board
        const boardGeometry = new THREE.PlaneGeometry(this.boardSize, this.boardSize);
        const boardMaterial = new THREE.MeshLambertMaterial({ 
            color: 0x90EE90,
            transparent: true,
            opacity: 0.8
        });
        const board = new THREE.Mesh(boardGeometry, boardMaterial);
        board.rotation.x = -Math.PI / 2;
        board.receiveShadow = true;
        this.scene.add(board);
    }

    createPath() {
        const pathGroup = new THREE.Group();
        
        for (let i = 0; i < this.path3D.length - 1; i++) {
            const start = this.path3D[i];
            const end = this.path3D[i + 1];
            
            const distance = Math.sqrt(
                Math.pow(end.x - start.x, 2) + Math.pow(end.z - start.z, 2)
            );
            
            const pathGeometry = new THREE.PlaneGeometry(distance, 1.5);
            const pathMaterial = new THREE.MeshLambertMaterial({ color: 0xDEB887 });
            const pathSegment = new THREE.Mesh(pathGeometry, pathMaterial);
            
            // Position and rotate the path segment
            pathSegment.position.set(
                (start.x + end.x) / 2,
                0.01,
                (start.z + end.z) / 2
            );
            
            const angle = Math.atan2(end.z - start.z, end.x - start.x);
            pathSegment.rotation.y = angle;
            pathSegment.rotation.x = -Math.PI / 2;
            
            pathGroup.add(pathSegment);
        }
        
        this.scene.add(pathGroup);
    }

    createPlacementGrid() {
        this.placementGrid = [];
        
        for (let x = -this.boardSize / 2; x < this.boardSize / 2; x += this.gridSize) {
            for (let z = -this.boardSize / 2; z < this.boardSize / 2; z += this.gridSize) {
                const isOnPath = this.isOnPath3D(x, z);
                
                this.placementGrid.push({
                    position: { x, z },
                    occupied: isOnPath,
                    isPath: isOnPath,
                    tower: null
                });
            }
        }
    }

    isOnPath3D(x, z) {
        const pathWidth = 2;
        
        for (let i = 0; i < this.path3D.length - 1; i++) {
            const start = this.path3D[i];
            const end = this.path3D[i + 1];
            
            const dist = this.pointToLineDistance3D(x, z, start.x, start.z, end.x, end.z);
            if (dist < pathWidth / 2) {
                return true;
            }
        }
        return false;
    }

    pointToLineDistance3D(px, pz, x1, z1, x2, z2) {
        const A = px - x1;
        const B = pz - z1;
        const C = x2 - x1;
        const D = z2 - z1;
        
        const dot = A * C + B * D;
        const lenSq = C * C + D * D;
        
        if (lenSq === 0) return Math.sqrt(A * A + B * B);
        
        const param = dot / lenSq;
        let xx, zz;
        
        if (param < 0) {
            xx = x1;
            zz = z1;
        } else if (param > 1) {
            xx = x2;
            zz = z2;
        } else {
            xx = x1 + param * C;
            zz = z1 + param * D;
        }
        
        const dx = px - xx;
        const dz = pz - zz;
        return Math.sqrt(dx * dx + dz * dz);
    }

    setupControls() {
        // Orbit controls for camera (if available)
        if (typeof THREE.OrbitControls !== 'undefined') {
            console.log('Setting up OrbitControls...');
            this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
            this.controls.enableDamping = true;
            this.controls.dampingFactor = 0.05;
            this.controls.maxPolarAngle = Math.PI / 2.2; // Prevent going under ground
            this.controls.minDistance = 5;
            this.controls.maxDistance = 30;
            this.controls.target.set(0, 0, 0);
        } else {
            console.warn('OrbitControls not available - using fixed camera');
            this.controls = null;
        }
    }

    setupEventListeners() {
        // Mouse interaction
        this.renderer.domElement.addEventListener('mousemove', (event) => {
            this.onMouseMove(event);
        });
        
        this.renderer.domElement.addEventListener('click', (event) => {
            this.onMouseClick(event);
        });
        
        // Tower selection buttons
        document.querySelectorAll('.tower-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.selectedTowerType = e.target.dataset.tower;
                document.querySelectorAll('.tower-btn').forEach(b => b.classList.remove('selected'));
                e.target.classList.add('selected');
            });
        });

        // Game control buttons
        document.getElementById('start-wave').addEventListener('click', () => this.forceStartWave());
        document.getElementById('pause-game').addEventListener('click', () => this.togglePause());
        
        // Window resize
        window.addEventListener('resize', () => this.onWindowResize());
    }

    onMouseMove(event) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        
        this.updateHover();
    }

    updateHover() {
        if (!this.selectedTowerType) return;
        
        this.raycaster.setFromCamera(this.mouse, this.camera);
        
        // Create a plane for intersection testing
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        const intersectPoint = new THREE.Vector3();
        this.raycaster.ray.intersectPlane(plane, intersectPoint);
        
        // Snap to grid
        const gridX = Math.round(intersectPoint.x / this.gridSize) * this.gridSize;
        const gridZ = Math.round(intersectPoint.z / this.gridSize) * this.gridSize;
        
        // Find the cell
        const cell = this.placementGrid.find(cell => 
            Math.abs(cell.position.x - gridX) < 0.1 && 
            Math.abs(cell.position.z - gridZ) < 0.1
        );
        
        if (cell && cell !== this.hoveredCell) {
            this.hoveredCell = cell;
            this.updatePreviewTower();
        }
    }

    updatePreviewTower() {
        // Remove old preview
        if (this.previewTower) {
            this.scene.remove(this.previewTower);
            this.previewTower = null;
        }
        
        if (!this.hoveredCell || !this.selectedTowerType) return;
        
        const canPlace = !this.hoveredCell.occupied && 
                        this.gold >= this.getTowerCost(this.selectedTowerType);
        
        // Create preview tower
        this.previewTower = this.create3DTower(
            this.hoveredCell.position.x,
            this.hoveredCell.position.z,
            this.selectedTowerType,
            true // isPreview
        );
        
        // Set preview material
        if (this.previewTower) {
            this.previewTower.traverse((child) => {
                if (child.isMesh) {
                    child.material = child.material.clone();
                    child.material.transparent = true;
                    child.material.opacity = canPlace ? 0.7 : 0.4;
                    if (!canPlace) {
                        child.material.color.setHex(0xff0000);
                    }
                }
            });
            
            this.scene.add(this.previewTower);
        }
    }

    onMouseClick(event) {
        if (!this.selectedTowerType || !this.hoveredCell) return;
        
        this.placeTower(this.hoveredCell.position.x, this.hoveredCell.position.z);
    }

    placeTower(x, z) {
        const cell = this.placementGrid.find(cell => 
            Math.abs(cell.position.x - x) < 0.1 && 
            Math.abs(cell.position.z - z) < 0.1
        );
        
        if (!cell || cell.occupied) return;
        
        const towerCost = this.getTowerCost(this.selectedTowerType);
        if (this.gold < towerCost) return;
        
        // Create 3D tower
        const tower3D = this.create3DTower(x, z, this.selectedTowerType, false);
        if (!tower3D) return;
        
        const towerData = {
            mesh: tower3D,
            position: { x, z },
            type: this.selectedTowerType,
            range: this.getTowerRange(this.selectedTowerType),
            damage: this.getTowerDamage(this.selectedTowerType),
            fireRate: this.getTowerFireRate(this.selectedTowerType),
            lastShot: 0
        };
        
        this.towers.push(towerData);
        this.scene.add(tower3D);
        
        this.gold -= towerCost;
        cell.occupied = true;
        cell.tower = towerData;
        
        if (this.audioSystem) this.audioSystem.playSound('towerPlace');
        
        this.updateUI();
        this.clearTowerSelection();
    }

    create3DTower(x, z, type, isPreview = false) {
        const group = new THREE.Group();
        
        let baseColor, topColor, height;
        switch (type) {
            case 'basic':
                baseColor = 0x8B4513;
                topColor = 0xA0522D;
                height = 1.5;
                break;
            case 'ice':
                baseColor = 0x87CEEB;
                topColor = 0xB0E0E6;
                height = 2;
                break;
            case 'fire':
                baseColor = 0xFF4500;
                topColor = 0xFF6347;
                height = 2.5;
                break;
            default:
                baseColor = 0x8B4513;
                topColor = 0xA0522D;
                height = 1.5;
        }
        
        // Tower base
        const baseGeometry = new THREE.CylinderGeometry(0.5, 0.7, height, 8);
        const baseMaterial = new THREE.MeshLambertMaterial({ color: baseColor });
        const base = new THREE.Mesh(baseGeometry, baseMaterial);
        base.position.y = height / 2;
        base.castShadow = true;
        group.add(base);
        
        // Tower top
        const topGeometry = new THREE.CylinderGeometry(0.3, 0.4, 0.5, 8);
        const topMaterial = new THREE.MeshLambertMaterial({ color: topColor });
        const top = new THREE.Mesh(topGeometry, topMaterial);
        top.position.y = height + 0.25;
        top.castShadow = true;
        group.add(top);
        
        // Position the tower
        group.position.set(x, 0, z);
        
        return group;
    }

    clearTowerSelection() {
        this.selectedTowerType = null;
        document.querySelectorAll('.tower-btn').forEach(b => b.classList.remove('selected'));
        
        if (this.previewTower) {
            this.scene.remove(this.previewTower);
            this.previewTower = null;
        }
        
        this.hoveredCell = null;
    }

    getTowerCost(type) {
        const costs = { basic: 20, ice: 40, fire: 60 };
        return costs[type] || 20;
    }

    getTowerRange(type) {
        const ranges = { basic: 4, ice: 3.5, fire: 4.5 };
        return ranges[type] || 4;
    }

    getTowerDamage(type) {
        const damages = { basic: 10, ice: 8, fire: 15 };
        return damages[type] || 10;
    }

    getTowerFireRate(type) {
        const rates = { basic: 30, ice: 20, fire: 40 };
        return rates[type] || 30;
    }

    onWindowResize() {
        this.camera.aspect = this.container.clientWidth / this.container.clientHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    }

    // Copy countdown methods from original GameEngine
    startWaveCountdown() {
        if (this.gameState !== 'waiting' || this.isCountingDown) return;
        
        this.isCountingDown = true;
        this.autoWaveCountdown = 10;
        this.updateCountdownDisplay();
        
        this.countdownTimer = setInterval(() => {
            this.autoWaveCountdown--;
            this.updateCountdownDisplay();
            
            if (this.audioSystem) {
                if (this.autoWaveCountdown <= 3 && this.autoWaveCountdown > 0) {
                    this.audioSystem.playSound('countdownFinal');
                } else if (this.autoWaveCountdown <= 5 && this.autoWaveCountdown > 3) {
                    this.audioSystem.playSound('countdownDramatic');
                } else if (this.autoWaveCountdown > 5) {
                    this.audioSystem.playSound('countdownTick');
                }
                
                if (this.autoWaveCountdown === 0) {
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
    }

    getCountdownColor(countdown) {
        if (countdown > 7) return 'linear-gradient(135deg, #667eea, #764ba2)';
        if (countdown > 5) return 'linear-gradient(135deg, #f093fb, #f5576c)';
        if (countdown > 3) return 'linear-gradient(135deg, #ffecd2, #fcb69f)';
        return 'linear-gradient(135deg, #ff0000, #cc0000)';
    }

    forceStartWave() {
        if (this.isCountingDown) {
            clearInterval(this.countdownTimer);
            this.isCountingDown = false;
        }
        this.startWave();
    }

    startWave() {
        if (this.gameState !== 'waiting') return;
        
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
        
        const startButton = document.getElementById('start-wave');
        startButton.textContent = `Wave ${this.wave} In Progress...`;
        startButton.style.background = 'linear-gradient(135deg, #28a745, #20c997)';
        startButton.disabled = true;
    }

    togglePause() {
        if (this.gameState === 'playing') {
            this.gameState = 'paused';
            document.getElementById('pause-game').textContent = 'Resume';
        } else if (this.gameState === 'paused') {
            this.gameState = 'playing';
            document.getElementById('pause-game').textContent = 'Pause';
        }
    }

    updateUI() {
        document.getElementById('lives').textContent = this.lives;
        document.getElementById('gold').textContent = this.gold;
        document.getElementById('wave').textContent = this.wave;
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        
        if (this.controls) {
            this.controls.update();
        }
        
        // Update game logic here
        this.update();
        
        // Render the scene
        if (this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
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
                this.scene.remove(enemy.mesh);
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
                this.scene.remove(projectile.mesh);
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
            basic: { hp: 20 + this.wave * 5, speed: 0.02, reward: 10, color: 0xFF6B6B },
            fast: { hp: 15 + this.wave * 3, speed: 0.03, reward: 15, color: 0x4ECDC4 },
            strong: { hp: 40 + this.wave * 8, speed: 0.015, reward: 25, color: 0x45B7D1 }
        };
        
        let type = 'basic';
        const rand = Math.random();
        if (this.wave > 2 && rand < 0.3) type = 'fast';
        if (this.wave > 4 && rand < 0.2) type = 'strong';
        
        const enemyData = enemyTypes[type];
        const enemy3D = this.create3DEnemy(enemyData);
        
        const enemy = {
            ...enemyData,
            maxHp: enemyData.hp,
            mesh: enemy3D,
            pathIndex: 0,
            pathProgress: 0,
            position: { x: this.path3D[0].x, z: this.path3D[0].z },
            slowEffect: 1,
            slowDuration: 0
        };
        
        this.enemies.push(enemy);
        this.scene.add(enemy3D);
        this.enemiesSpawned++;
    }

    create3DEnemy(enemyData) {
        const group = new THREE.Group();
        
        // Enemy body
        const bodyGeometry = new THREE.SphereGeometry(0.3, 8, 6);
        const bodyMaterial = new THREE.MeshLambertMaterial({ color: enemyData.color });
        const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
        body.position.y = 0.3;
        body.castShadow = true;
        group.add(body);
        
        // Health bar background
        const healthBarBg = new THREE.PlaneGeometry(0.8, 0.1);
        const healthBarBgMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
        const healthBarBgMesh = new THREE.Mesh(healthBarBg, healthBarBgMat);
        healthBarBgMesh.position.y = 0.8;
        healthBarBgMesh.lookAt(0, 0.8, 1); // Face camera
        group.add(healthBarBgMesh);
        
        // Health bar
        const healthBarGeometry = new THREE.PlaneGeometry(0.7, 0.08);
        const healthBarMaterial = new THREE.MeshBasicMaterial({ color: 0x00FF00 });
        const healthBarMesh = new THREE.Mesh(healthBarGeometry, healthBarMaterial);
        healthBarMesh.position.y = 0.8;
        healthBarMesh.position.z = 0.001; // Slightly in front
        healthBarMesh.lookAt(0, 0.8, 1); // Face camera
        group.add(healthBarMesh);
        
        // Store reference to health bar for updates
        group.healthBar = healthBarMesh;
        
        return group;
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
        
        if (enemy.pathIndex >= this.path3D.length - 1) {
            enemy.reachedEnd = true;
            return;
        }
        
        const currentTarget = this.path3D[enemy.pathIndex + 1];
        const currentStart = this.path3D[enemy.pathIndex];
        
        // Move along path
        enemy.pathProgress += currentSpeed;
        
        if (enemy.pathProgress >= 1) {
            enemy.pathIndex++;
            enemy.pathProgress = 0;
            if (enemy.pathIndex >= this.path3D.length - 1) {
                enemy.reachedEnd = true;
                return;
            }
        }
        
        // Interpolate position
        const start = this.path3D[enemy.pathIndex];
        const end = this.path3D[enemy.pathIndex + 1];
        
        if (start && end) {
            enemy.position.x = start.x + (end.x - start.x) * enemy.pathProgress;
            enemy.position.z = start.z + (end.z - start.z) * enemy.pathProgress;
            
            // Update mesh position
            enemy.mesh.position.set(enemy.position.x, 0, enemy.position.z);
            
            // Update health bar
            if (enemy.mesh.healthBar) {
                const healthPercent = enemy.hp / enemy.maxHp;
                enemy.mesh.healthBar.scale.x = healthPercent;
                enemy.mesh.healthBar.material.color.setHex(
                    healthPercent > 0.5 ? 0x00FF00 : 
                    healthPercent > 0.25 ? 0xFFFF00 : 0xFF0000
                );
            }
        }
    }

    findTarget(tower) {
        let closest = null;
        let closestDist = tower.range;
        
        this.enemies.forEach(enemy => {
            const dist = Math.sqrt(
                (enemy.position.x - tower.position.x) ** 2 + 
                (enemy.position.z - tower.position.z) ** 2
            );
            
            if (dist <= closestDist) {
                closest = enemy;
                closestDist = dist;
            }
        });
        
        return closest;
    }

    fireTower(tower, target) {
        const projectile3D = this.create3DProjectile(tower, target);
        
        const projectile = {
            mesh: projectile3D,
            startPos: { x: tower.position.x, y: 1.5, z: tower.position.z },
            targetPos: { x: target.position.x, y: 0.3, z: target.position.z },
            speed: 0.3,
            progress: 0,
            damage: tower.damage,
            tower: tower,
            target: target
        };
        
        this.projectiles.push(projectile);
        this.scene.add(projectile3D);
        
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

    create3DProjectile(tower, target) {
        let geometry, material;
        
        switch (tower.type) {
            case 'ice':
                geometry = new THREE.SphereGeometry(0.1, 6, 4);
                material = new THREE.MeshBasicMaterial({ color: 0x87CEEB });
                break;
            case 'fire':
                geometry = new THREE.SphereGeometry(0.15, 8, 6);
                material = new THREE.MeshBasicMaterial({ color: 0xFF4500 });
                break;
            default:
                geometry = new THREE.SphereGeometry(0.08, 6, 4);
                material = new THREE.MeshBasicMaterial({ color: 0xFFD700 });
        }
        
        const projectile = new THREE.Mesh(geometry, material);
        return projectile;
    }

    updateProjectile(projectile) {
        projectile.progress += projectile.speed;
        
        if (projectile.progress >= 1) {
            // Hit target
            this.hitEnemy(projectile.target, projectile.damage, projectile.tower);
            projectile.remove = true;
        } else {
            // Update position
            const start = projectile.startPos;
            const end = projectile.targetPos;
            
            projectile.mesh.position.set(
                start.x + (end.x - start.x) * projectile.progress,
                start.y + (end.y - start.y) * projectile.progress,
                start.z + (end.z - start.z) * projectile.progress
            );
        }
    }

    hitEnemy(enemy, damage, tower) {
        enemy.hp -= damage;
        
        if (this.audioSystem) this.audioSystem.playSound('enemyHit');
        
        // Apply tower effects
        if (tower.type === 'ice') {
            enemy.slowEffect = 0.5;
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
        
        // Remove enemy mesh
        this.scene.remove(enemy.mesh);
        const index = this.enemies.indexOf(enemy);
        if (index > -1) {
            this.enemies.splice(index, 1);
        }
        
        this.updateUI();
    }

    completeWave() {
        this.gameState = 'waiting';
        this.wave++;
        this.gold += 50;
        
        if (this.audioSystem) {
            this.audioSystem.playSound('waveComplete');
            this.audioSystem.playSound('goldEarn');
        }
        
        const startButton = document.getElementById('start-wave');
        startButton.disabled = false;
        startButton.style.background = 'linear-gradient(135deg, #667eea, #764ba2)';
        startButton.style.transform = 'scale(1)';
        startButton.style.boxShadow = 'none';
        
        this.updateUI();
        
        if (this.wave % 3 === 0) {
            document.dispatchEvent(new CustomEvent('showBonus', {
                detail: { wave: this.wave }
            }));
        } else {
            setTimeout(() => {
                this.startWaveCountdown();
            }, 2000);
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
}