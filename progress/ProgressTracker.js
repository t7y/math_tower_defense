export class ProgressTracker {
    constructor() {
        this.storageKey = 'mathTowerDefense';
        this.defaultData = {
            quizResults: [],
            gameStats: {
                highestWave: 1,
                totalGamesPlayed: 0,
                totalEnemiesKilled: 0,
                bestScore: 0,
                totalPlayTime: 0
            },
            unlocks: {
                towers: ['basic', 'ice'],
                abilities: [],
                difficulty: 'easy'
            },
            achievements: [],
            settings: {
                soundEnabled: true,
                musicEnabled: true,
                difficulty: 'normal'
            },
            lastPlayed: null,
            streaks: {
                current: 0,
                longest: 0,
                lastPlayDate: null
            }
        };
        
        this.loadData();
    }

    loadData() {
        try {
            const stored = localStorage.getItem(this.storageKey);
            this.data = stored ? { ...this.defaultData, ...JSON.parse(stored) } : { ...this.defaultData };
        } catch (error) {
            console.warn('Failed to load progress data, using defaults:', error);
            this.data = { ...this.defaultData };
        }
    }

    saveData() {
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(this.data));
        } catch (error) {
            console.error('Failed to save progress data:', error);
        }
    }

    // Quiz Progress Methods
    saveQuizResults(results) {
        const quizResult = {
            ...results,
            id: Date.now(),
            timestamp: new Date().toISOString()
        };
        
        this.data.quizResults.push(quizResult);
        
        // Keep only last 10 quiz results
        if (this.data.quizResults.length > 10) {
            this.data.quizResults = this.data.quizResults.slice(-10);
        }
        
        // Update unlocks based on performance
        this.updateUnlocks(results.performance);
        
        // Update streaks
        this.updateStreaks();
        
        this.saveData();
        return quizResult;
    }

    getLatestQuizResult() {
        return this.data.quizResults[this.data.quizResults.length - 1] || null;
    }

    getQuizAverage() {
        if (this.data.quizResults.length === 0) return 0;
        
        const total = this.data.quizResults.reduce((sum, result) => sum + result.percentage, 0);
        return Math.round(total / this.data.quizResults.length);
    }

    // Game Progress Methods
    saveGameResult(gameResult) {
        const result = {
            ...gameResult,
            id: Date.now(),
            timestamp: new Date().toISOString(),
            playTime: gameResult.playTime || 0
        };
        
        // Update game stats
        this.data.gameStats.totalGamesPlayed++;
        this.data.gameStats.totalEnemiesKilled += gameResult.enemiesKilled || 0;
        this.data.gameStats.totalPlayTime += result.playTime;
        
        if (gameResult.wave > this.data.gameStats.highestWave) {
            this.data.gameStats.highestWave = gameResult.wave;
        }
        
        if (gameResult.score > this.data.gameStats.bestScore) {
            this.data.gameStats.bestScore = gameResult.score;
        }
        
        // Check for achievements
        this.checkAchievements(result);
        
        this.data.lastPlayed = new Date().toISOString();
        this.saveData();
        
        return result;
    }

    // Unlock System
    updateUnlocks(performance) {
        const newUnlocks = this.determineUnlocks(performance);
        
        // Merge new unlocks with existing ones
        newUnlocks.towers.forEach(tower => {
            if (!this.data.unlocks.towers.includes(tower)) {
                this.data.unlocks.towers.push(tower);
            }
        });
        
        newUnlocks.abilities.forEach(ability => {
            if (!this.data.unlocks.abilities.includes(ability)) {
                this.data.unlocks.abilities.push(ability);
            }
        });
        
        // Update difficulty if better
        const difficultyLevels = { easy: 1, normal: 2, hard: 3 };
        if (difficultyLevels[newUnlocks.difficulty] > difficultyLevels[this.data.unlocks.difficulty]) {
            this.data.unlocks.difficulty = newUnlocks.difficulty;
        }
    }

    determineUnlocks(performance) {
        const unlocks = {
            towers: ['basic', 'ice'],
            abilities: [],
            difficulty: 'easy'
        };

        switch(performance) {
            case 'excellent':
                unlocks.towers = ['basic', 'ice', 'fire'];
                unlocks.abilities = ['speed-boost', 'extra-gold'];
                unlocks.difficulty = 'hard';
                break;
            case 'great':
                unlocks.towers = ['basic', 'ice', 'fire'];
                unlocks.abilities = ['speed-boost'];
                unlocks.difficulty = 'normal';
                break;
            case 'good':
                unlocks.towers = ['basic', 'ice'];
                unlocks.difficulty = 'normal';
                break;
            case 'fair':
                unlocks.towers = ['basic', 'ice'];
                unlocks.difficulty = 'easy';
                break;
            default: // needs-practice
                unlocks.towers = ['basic'];
                unlocks.difficulty = 'easy';
                break;
        }

        return unlocks;
    }

    getUnlocks() {
        return { ...this.data.unlocks };
    }

    // Achievement System
    checkAchievements(gameResult) {
        const achievements = [
            {
                id: 'first_game',
                name: 'Tower Commander',
                description: 'Complete your first tower defense game',
                condition: () => this.data.gameStats.totalGamesPlayed === 1,
                icon: '🏰'
            },
            {
                id: 'wave_10',
                name: 'Wave Warrior',
                description: 'Reach wave 10',
                condition: () => gameResult.wave >= 10,
                icon: '🌊'
            },
            {
                id: 'hundred_enemies',
                name: 'Enemy Slayer',
                description: 'Defeat 100 enemies total',
                condition: () => this.data.gameStats.totalEnemiesKilled >= 100,
                icon: '⚔️'
            },
            {
                id: 'perfect_quiz',
                name: 'Math Master',
                description: 'Score 100% on a math quiz',
                condition: () => {
                    const latest = this.getLatestQuizResult();
                    return latest && latest.percentage === 100;
                },
                icon: '🧠'
            },
            {
                id: 'play_streak_7',
                name: 'Dedicated Learner',
                description: 'Play for 7 days in a row',
                condition: () => this.data.streaks.current >= 7,
                icon: '🔥'
            },
            {
                id: 'high_score_1000',
                name: 'Score Champion',
                description: 'Achieve a score of 1000 points',
                condition: () => gameResult.score >= 1000,
                icon: '🏆'
            }
        ];

        achievements.forEach(achievement => {
            if (!this.hasAchievement(achievement.id) && achievement.condition()) {
                this.unlockAchievement(achievement);
            }
        });
    }

    hasAchievement(achievementId) {
        return this.data.achievements.some(a => a.id === achievementId);
    }

    unlockAchievement(achievement) {
        const unlockedAchievement = {
            ...achievement,
            unlockedAt: new Date().toISOString()
        };
        
        this.data.achievements.push(unlockedAchievement);
        
        // Dispatch event for UI notification
        document.dispatchEvent(new CustomEvent('achievementUnlocked', {
            detail: unlockedAchievement
        }));
    }

    getAchievements() {
        return [...this.data.achievements];
    }

    // Streak System
    updateStreaks() {
        const today = new Date().toDateString();
        const lastPlay = this.data.streaks.lastPlayDate;
        
        if (lastPlay === today) {
            // Already played today, no change
            return;
        }
        
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        
        if (lastPlay === yesterday.toDateString()) {
            // Played yesterday, continue streak
            this.data.streaks.current++;
        } else if (lastPlay !== null) {
            // Broke streak, reset to 1
            this.data.streaks.current = 1;
        } else {
            // First time playing
            this.data.streaks.current = 1;
        }
        
        // Update longest streak
        if (this.data.streaks.current > this.data.streaks.longest) {
            this.data.streaks.longest = this.data.streaks.current;
        }
        
        this.data.streaks.lastPlayDate = today;
    }

    // Statistics Methods
    getStats() {
        return {
            ...this.data.gameStats,
            quizAverage: this.getQuizAverage(),
            totalQuizzes: this.data.quizResults.length,
            achievements: this.data.achievements.length,
            currentStreak: this.data.streaks.current,
            longestStreak: this.data.streaks.longest,
            averagePlayTime: this.data.gameStats.totalGamesPlayed > 0 ? 
                Math.round(this.data.gameStats.totalPlayTime / this.data.gameStats.totalGamesPlayed) : 0
        };
    }

    // Settings Methods
    updateSettings(newSettings) {
        this.data.settings = { ...this.data.settings, ...newSettings };
        this.saveData();
    }

    getSettings() {
        return { ...this.data.settings };
    }

    // Data Export/Import (for backup/restore)
    exportData() {
        return JSON.stringify(this.data, null, 2);
    }

    importData(jsonString) {
        try {
            const importedData = JSON.parse(jsonString);
            this.data = { ...this.defaultData, ...importedData };
            this.saveData();
            return true;
        } catch (error) {
            console.error('Failed to import data:', error);
            return false;
        }
    }

    // Reset Methods
    resetProgress() {
        if (confirm('Are you sure you want to reset all progress? This cannot be undone.')) {
            this.data = { ...this.defaultData };
            this.saveData();
            return true;
        }
        return false;
    }

    resetQuizProgress() {
        this.data.quizResults = [];
        this.data.unlocks = { ...this.defaultData.unlocks };
        this.saveData();
    }

    resetGameProgress() {
        this.data.gameStats = { ...this.defaultData.gameStats };
        this.saveData();
    }
}