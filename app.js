import { QuizSystem } from './quiz/QuizSystem.js';
import { GameEngine } from './game/GameEngine.js';
import { BonusSystem } from './math/BonusSystem.js';
import { ProgressTracker } from './progress/ProgressTracker.js';
import { AudioSystem } from './ui/audio/AudioSystem.js';

class MathTowerDefenseApp {
    constructor() {
        this.currentScreen = 'quiz';
        this.progressTracker = new ProgressTracker();
        this.gameStartTime = null;
        
        // Initialize audio system
        this.audioSystem = new AudioSystem();
        
        this.initializeComponents();
        this.attachGlobalEventListeners();
        this.enableAudioOnUserInteraction();
        this.showWelcome();
    }

    initializeComponents() {
        // Initialize quiz system
        this.quizSystem = new QuizSystem(this.audioSystem);
        
        // Initialize canvas and game engine (but don't start yet)
        this.canvas = document.getElementById('game-canvas');
        this.gameEngine = null;
        
        // Initialize bonus system
        this.bonusSystem = new BonusSystem(this.audioSystem);
        
        // Setup UI elements
        this.setupResultsScreen();
    }

    attachGlobalEventListeners() {
        // Quiz completion
        document.addEventListener('quizComplete', (e) => {
            this.handleQuizComplete(e.detail);
        });

        // Game events
        document.addEventListener('gameOver', (e) => {
            this.handleGameOver(e.detail);
        });

        document.addEventListener('awardGold', (e) => {
            if (this.gameEngine) {
                this.gameEngine.gold += e.detail.amount;
                this.gameEngine.updateUI();
            }
        });

        document.addEventListener('resumeGame', () => {
            this.showScreen('game');
            // Start countdown after bonus is complete
            if (this.gameEngine && this.gameEngine.gameState === 'waiting') {
                setTimeout(() => {
                    this.gameEngine.startWaveCountdown();
                }, 1000);
            }
        });

        // Achievement notifications
        document.addEventListener('achievementUnlocked', (e) => {
            this.audioSystem.playSound('achievement');
            this.showAchievementNotification(e.detail);
        });

        // Results screen buttons
        document.getElementById('play-again').addEventListener('click', () => {
            this.audioSystem.playSound('buttonClick');
            this.startNewGame();
        });

        document.getElementById('new-quiz').addEventListener('click', () => {
            this.audioSystem.playSound('buttonClick');
            this.startNewQuiz();
        });


        // Sound settings modal
        document.getElementById('sound-settings').addEventListener('click', () => {
            this.audioSystem.playSound('buttonClick');
            this.showSoundSettings();
        });

        document.getElementById('close-sound-settings').addEventListener('click', () => {
            this.audioSystem.playSound('buttonClick');
            this.hideSoundSettings();
        });

        // Sound settings controls
        this.setupSoundControls();
    }

    enableAudioOnUserInteraction() {
        // Modern browsers require user interaction to play audio
        const enableAudio = () => {
            this.audioSystem.enableAudio();
            this.audioSystem.playBackgroundMusic();
            document.removeEventListener('click', enableAudio);
            document.removeEventListener('keydown', enableAudio);
            document.removeEventListener('touchstart', enableAudio);
        };

        document.addEventListener('click', enableAudio);
        document.addEventListener('keydown', enableAudio);
        document.addEventListener('touchstart', enableAudio);
    }

    showWelcome() {
        // Check if user has completed a quiz recently
        const latestQuiz = this.progressTracker.getLatestQuizResult();
        const stats = this.progressTracker.getStats();
        
        if (latestQuiz && this.isRecentQuiz(latestQuiz)) {
            // Show option to go directly to game or retake quiz
            this.showQuizOrGameChoice(latestQuiz);
        } else {
            // Start with quiz
            this.startQuiz();
        }
    }

    isRecentQuiz(quizResult) {
        const timeDiff = Date.now() - new Date(quizResult.completedAt).getTime();
        const hoursDiff = timeDiff / (1000 * 60 * 60);
        return hoursDiff < 24; // Consider recent if within 24 hours
    }

    showQuizOrGameChoice(latestQuiz) {
        // For now, just start with quiz - could enhance with choice dialog
        this.startQuiz();
    }

    startQuiz() {
        this.showScreen('quiz');
        this.quizSystem.start();
    }

    handleQuizComplete(results) {
        this.audioSystem.playSound('waveComplete');
        setTimeout(() => {
            this.startGame(results.unlocks);
        }, 1500);
    }

    startGame(unlocks) {
        this.showScreen('game');
        this.gameStartTime = Date.now();
        
        // Initialize game engine with unlocks
        this.gameEngine = new GameEngine(this.canvas, this.audioSystem);
        this.gameEngine.unlocks = unlocks || this.progressTracker.getUnlocks();
        
        // Apply unlocks to UI
        this.applyUnlocksToUI(this.gameEngine.unlocks);
        
        this.showGameInstructions();
    }

    applyUnlocksToUI(unlocks) {
        // Enable/disable tower buttons based on unlocks and gold
        this.updateTowerButtons(unlocks);
        
        // Set up gold update listener to refresh tower availability
        if (this.gameEngine && !this.goldUpdateListener) {
            this.goldUpdateListener = setInterval(() => {
                this.updateTowerButtons(unlocks);
            }, 100);
        }
    }

    updateTowerButtons(unlocks) {
        if (!this.gameEngine) return;
        
        document.querySelectorAll('.tower-btn').forEach(btn => {
            const towerType = btn.dataset.tower;
            const towerCost = this.gameEngine.getTowerCost(towerType);
            const hasEnoughGold = this.gameEngine.gold >= towerCost;
            const isUnlocked = unlocks.towers.includes(towerType);
            
            if (isUnlocked && hasEnoughGold) {
                btn.disabled = false;
                btn.style.opacity = '1';
                btn.title = `Cost: ${towerCost} gold`;
            } else if (isUnlocked && !hasEnoughGold) {
                btn.disabled = true;
                btn.style.opacity = '0.7';
                btn.title = `Need ${towerCost} gold (you have ${this.gameEngine.gold})`;
            } else {
                btn.disabled = true;
                btn.style.opacity = '0.5';
                btn.title = 'Complete quiz with better score to unlock';
            }
        });
    }

    showGameInstructions() {
        // Show brief instructions overlay
        const instructions = document.createElement('div');
        instructions.className = 'game-instructions';
        instructions.innerHTML = `
            <div class="instructions-content">
                <h3>🎮 How to Play</h3>
                <ul>
                    <li>🗼 Click a tower, then click on the map to place it</li>
                    <li>⚡ Towers automatically shoot at enemies</li>
                    <li>▶️ Click "Start Wave" to begin each wave</li>
                    <li>🎯 Solve bonus math problems for extra gold!</li>
                    <li>❤️ Don't let enemies reach the end!</li>
                </ul>
                <button id="start-playing" class="btn">Start Playing!</button>
            </div>
        `;
        
        instructions.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.8);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 1000;
        `;
        
        instructions.querySelector('.instructions-content').style.cssText = `
            background: white;
            padding: 30px;
            border-radius: 20px;
            text-align: center;
            max-width: 500px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
        `;
        
        instructions.querySelector('ul').style.cssText = `
            text-align: left;
            margin: 20px 0;
            line-height: 1.8;
        `;
        
        document.body.appendChild(instructions);
        
        instructions.querySelector('#start-playing').addEventListener('click', () => {
            instructions.remove();
        });
    }

    startNewGame() {
        // Clear existing gold listener
        if (this.goldUpdateListener) {
            clearInterval(this.goldUpdateListener);
            this.goldUpdateListener = null;
        }
        
        if (this.gameEngine) {
            // Reset game engine
            this.gameEngine = new GameEngine(this.canvas, this.audioSystem);
            this.gameEngine.unlocks = this.progressTracker.getUnlocks();
            this.applyUnlocksToUI(this.gameEngine.unlocks);
        }
        this.gameStartTime = Date.now();
        this.showScreen('game');
    }

    handleGameOver(results) {
        const playTime = this.gameStartTime ? Date.now() - this.gameStartTime : 0;
        const gameResult = {
            ...results,
            playTime: Math.floor(playTime / 1000) // Convert to seconds
        };
        
        // Save game result
        this.progressTracker.saveGameResult(gameResult);
        
        // Show results
        this.showResults(gameResult);
    }

    showResults(gameResult) {
        const stats = this.progressTracker.getStats();
        
        // Determine result message
        let title = '🎉 Great Job!';
        let message = 'You did your best!';
        
        if (gameResult.wave >= 15) {
            title = '🏆 Incredible!';
            message = 'You\'re a tower defense master!';
        } else if (gameResult.wave >= 10) {
            title = '⭐ Excellent!';
            message = 'Amazing tower defense skills!';
        } else if (gameResult.wave >= 5) {
            title = '👏 Well Done!';
            message = 'You\'re getting the hang of it!';
        }
        
        document.getElementById('results-title').textContent = title;
        document.getElementById('results-stats').innerHTML = `
            <div class="result-summary">
                <h3>${message}</h3>
            </div>
            
            <div class="stats-grid">
                <div class="stat-item">
                    <strong>Wave Reached:</strong> ${gameResult.wave}
                </div>
                <div class="stat-item">
                    <strong>Enemies Defeated:</strong> ${gameResult.enemiesKilled || 0}
                </div>
                <div class="stat-item">
                    <strong>Score:</strong> ${gameResult.score.toLocaleString()}
                </div>
                <div class="stat-item">
                    <strong>Play Time:</strong> ${this.formatTime(gameResult.playTime)}
                </div>
            </div>
            
            <div class="overall-stats">
                <h4>📊 Your Progress</h4>
                <div class="progress-grid">
                    <div class="progress-item">
                        <strong>Best Wave:</strong> ${stats.highestWave}
                    </div>
                    <div class="progress-item">
                        <strong>Best Score:</strong> ${stats.bestScore.toLocaleString()}
                    </div>
                    <div class="progress-item">
                        <strong>Total Games:</strong> ${stats.totalGamesPlayed}
                    </div>
                    <div class="progress-item">
                        <strong>Quiz Average:</strong> ${stats.quizAverage}%
                    </div>
                </div>
            </div>
            
            ${stats.achievements > 0 ? `
                <div class="achievements-summary">
                    <h4>🏅 Achievements: ${stats.achievements}</h4>
                </div>
            ` : ''}
        `;
        
        // Add some CSS for the results layout
        const style = document.createElement('style');
        style.textContent = `
            .stats-grid, .progress-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
                gap: 15px;
                margin: 20px 0;
            }
            
            .stat-item, .progress-item {
                background: #f8f9fa;
                padding: 15px;
                border-radius: 10px;
                text-align: center;
            }
            
            .result-summary {
                text-align: center;
                margin-bottom: 30px;
                padding: 20px;
                background: linear-gradient(135deg, #667eea, #764ba2);
                color: white;
                border-radius: 15px;
            }
            
            .overall-stats, .achievements-summary {
                margin-top: 30px;
                padding: 20px;
                background: #e6f3ff;
                border-radius: 15px;
            }
            
            .overall-stats h4, .achievements-summary h4 {
                text-align: center;
                color: #4a5568;
                margin-bottom: 15px;
            }
        `;
        
        if (!document.querySelector('#results-styles')) {
            style.id = 'results-styles';
            document.head.appendChild(style);
        }
        
        this.showScreen('results');
    }

    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    showAchievementNotification(achievement) {
        const notification = document.createElement('div');
        notification.className = 'achievement-notification';
        notification.innerHTML = `
            <h4>${achievement.icon} ${achievement.name}</h4>
            <p>${achievement.description}</p>
        `;
        
        document.body.appendChild(notification);
        
        // Animate in
        setTimeout(() => notification.classList.add('show'), 100);
        
        // Auto-remove after 4 seconds
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 500);
        }, 4000);
        
        // Click to dismiss
        notification.addEventListener('click', () => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 500);
        });
    }

    startNewQuiz() {
        this.showScreen('quiz');
        this.quizSystem.start();
    }

    showScreen(screenName) {
        // Hide all screens
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });
        
        // Show target screen
        const targetScreen = document.getElementById(`${screenName}-container`);
        if (targetScreen) {
            targetScreen.classList.add('active');
            this.currentScreen = screenName;
        }
    }

    setupResultsScreen() {
        // Results screen is set up in handleGameOver
    }

    setupSoundControls() {
        const soundEnabled = document.getElementById('sound-enabled');
        const musicEnabled = document.getElementById('music-enabled');
        const masterVolume = document.getElementById('master-volume');
        const sfxVolume = document.getElementById('sfx-volume');
        const musicVolume = document.getElementById('music-volume');

        // Volume displays
        const masterDisplay = document.getElementById('master-volume-display');
        const sfxDisplay = document.getElementById('sfx-volume-display');
        const musicDisplay = document.getElementById('music-volume-display');

        // Sound enable/disable
        soundEnabled.addEventListener('change', (e) => {
            this.audioSystem.setSoundEnabled(e.target.checked);
            this.audioSystem.playSound('buttonClick');
        });

        musicEnabled.addEventListener('change', (e) => {
            this.audioSystem.setMusicEnabled(e.target.checked);
            this.audioSystem.playSound('buttonClick');
        });

        // Volume controls
        masterVolume.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            this.audioSystem.setMasterVolume(value);
            masterDisplay.textContent = Math.round(value * 100) + '%';
        });

        sfxVolume.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            this.audioSystem.setSfxVolume(value);
            sfxDisplay.textContent = Math.round(value * 100) + '%';
        });

        musicVolume.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            this.audioSystem.setMusicVolume(value);
            musicDisplay.textContent = Math.round(value * 100) + '%';
        });

        // Test sound buttons
        sfxVolume.addEventListener('change', () => {
            this.audioSystem.playSound('buttonClick');
        });
    }

    showSoundSettings() {
        const modal = document.getElementById('sound-modal');
        modal.classList.remove('hidden');
        
        // Update controls with current settings
        document.getElementById('sound-enabled').checked = this.audioSystem.soundEnabled;
        document.getElementById('music-enabled').checked = this.audioSystem.musicEnabled;
        document.getElementById('master-volume').value = this.audioSystem.masterVolume;
        document.getElementById('sfx-volume').value = this.audioSystem.sfxVolume;
        document.getElementById('music-volume').value = this.audioSystem.musicVolume;
        
        // Update displays
        document.getElementById('master-volume-display').textContent = Math.round(this.audioSystem.masterVolume * 100) + '%';
        document.getElementById('sfx-volume-display').textContent = Math.round(this.audioSystem.sfxVolume * 100) + '%';
        document.getElementById('music-volume-display').textContent = Math.round(this.audioSystem.musicVolume * 100) + '%';
    }

    hideSoundSettings() {
        document.getElementById('sound-modal').classList.add('hidden');
    }

}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new MathTowerDefenseApp();
});

// Handle page visibility for pause/resume
document.addEventListener('visibilitychange', () => {
    if (document.hidden && window.gameApp && window.gameApp.gameEngine) {
        // Auto-pause when tab becomes hidden
        if (window.gameApp.gameEngine.gameState === 'playing') {
            window.gameApp.gameEngine.togglePause();
        }
    }
});

// Export for debugging
window.MathTowerDefenseApp = MathTowerDefenseApp;