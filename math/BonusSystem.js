import { bonusQuestions } from '../quiz/questions.js';

export class BonusSystem {
    constructor(audioSystem = null) {
        this.questions = [...bonusQuestions];
        this.currentQuestion = null;
        this.isActive = false;
        this.audioSystem = audioSystem;
        
        // Wave bonus tracking
        this.waveQuestions = [];
        this.currentWaveQuestionIndex = 0;
        this.questionsPerWave = 3;
        
        this.initializeElements();
        this.attachEventListeners();
    }

    initializeElements() {
        this.bonusContainer = document.getElementById('bonus-container');
        this.bonusQuestion = document.getElementById('bonus-question');
        this.bonusOptions = document.getElementById('bonus-options');
        this.bonusFeedback = document.getElementById('bonus-feedback');
        this.continueButton = document.getElementById('continue-game');
        this.skipButton = document.getElementById('skip-bonus');
    }

    attachEventListeners() {
        this.continueButton.addEventListener('click', () => this.continueToGame());
        this.skipButton.addEventListener('click', () => this.skipBonus());
        
        // Listen for bonus trigger events
        document.addEventListener('showBonus', (e) => {
            this.showBonusQuestion(e.detail.wave);
        });
    }

    showBonusQuestion(wave) {
        if (this.questions.length < this.questionsPerWave) {
            this.questions = [...bonusQuestions]; // Reset questions if not enough left
        }
        
        // Select 3 random questions for this wave
        this.waveQuestions = [];
        this.currentWaveQuestionIndex = 0;
        
        for (let i = 0; i < this.questionsPerWave; i++) {
            const randomIndex = Math.floor(Math.random() * this.questions.length);
            this.waveQuestions.push(this.questions.splice(randomIndex, 1)[0]);
        }
        
        this.currentQuestion = this.waveQuestions[0];
        this.isActive = true;
        this.displayQuestion();
        this.showBonusScreen();
    }

    displayQuestion() {
        this.bonusQuestion.innerHTML = `
            <div class="question-progress">Question ${this.currentWaveQuestionIndex + 1} of ${this.questionsPerWave}</div>
            <h3>${this.currentQuestion.question}</h3>
            <p class="bonus-reward">💰 Reward: ${this.currentQuestion.reward} gold</p>
        `;

        this.bonusOptions.innerHTML = this.currentQuestion.options.map((option, index) => `
            <button class="bonus-option-btn" data-index="${index}">
                ${option}
            </button>
        `).join('');

        // Hide feedback and continue button initially
        this.bonusFeedback.classList.add('hidden');
        this.continueButton.classList.add('hidden');
        this.skipButton.classList.remove('hidden');

        // Attach option click listeners
        this.bonusOptions.querySelectorAll('.bonus-option-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                if (this.audioSystem) this.audioSystem.playSound('buttonClick');
                this.selectAnswer(parseInt(e.target.dataset.index));
            });
        });
    }

    selectAnswer(selectedIndex) {
        const isCorrect = selectedIndex === this.currentQuestion.correct;
        
        if (this.audioSystem) {
            this.audioSystem.playSound(isCorrect ? 'quizCorrect' : 'quizIncorrect');
        }
        
        // Show feedback
        this.showFeedback(isCorrect);
        
        // Disable option buttons and highlight correct answer
        this.bonusOptions.querySelectorAll('.bonus-option-btn').forEach(btn => {
            btn.disabled = true;
            const buttonIndex = parseInt(btn.dataset.index);
            
            if (buttonIndex === this.currentQuestion.correct) {
                btn.classList.add('correct');
            } else if (buttonIndex === selectedIndex && !isCorrect) {
                btn.classList.add('incorrect');
            }
        });

        // Award gold if correct
        if (isCorrect) {
            this.awardGold(this.currentQuestion.reward);
            if (this.audioSystem) this.audioSystem.playSound('goldEarn');
        }

        // Update button text based on remaining questions
        if (this.currentWaveQuestionIndex < this.questionsPerWave - 1) {
            this.continueButton.textContent = 'Next Question';
        } else {
            this.continueButton.textContent = 'Continue to Game';
        }

        // Show continue button, hide skip
        this.continueButton.classList.remove('hidden');
        this.skipButton.classList.add('hidden');
    }

    showFeedback(isCorrect) {
        const messages = {
            correct: [
                "🌟 Excellent! You've earned bonus gold!",
                "🎯 Perfect! Keep up the great work!",
                "✨ Amazing! You're a math star!",
                "🏆 Outstanding! Well done!",
                "🎉 Fantastic! You got it right!"
            ],
            incorrect: [
                "💡 Not quite, but great effort!",
                "🤔 Close! Keep practicing!",
                "📚 Good try! Learning is a journey!",
                "🎯 Almost there! You're improving!",
                "💪 Nice attempt! Don't give up!"
            ]
        };

        const messageList = isCorrect ? messages.correct : messages.incorrect;
        const randomMessage = messageList[Math.floor(Math.random() * messageList.length)];

        this.bonusFeedback.innerHTML = `
            <div class="bonus-feedback-content ${isCorrect ? 'correct' : 'incorrect'}">
                <h4>${randomMessage}</h4>
                ${isCorrect ? 
                    `<p>You earned <strong>${this.currentQuestion.reward} gold</strong>! 💰</p>` : 
                    `<p>The correct answer was: <strong>${this.currentQuestion.options[this.currentQuestion.correct]}</strong></p>`
                }
            </div>
        `;
        
        this.bonusFeedback.classList.remove('hidden');
    }

    awardGold(amount) {
        // Dispatch event to update game gold
        document.dispatchEvent(new CustomEvent('awardGold', {
            detail: { amount }
        }));
    }

    continueToGame() {
        // Check if there are more questions in this wave
        if (this.currentWaveQuestionIndex < this.questionsPerWave - 1) {
            // Move to next question
            this.currentWaveQuestionIndex++;
            this.currentQuestion = this.waveQuestions[this.currentWaveQuestionIndex];
            this.displayQuestion();
        } else {
            // Finished all questions for this wave
            this.isActive = false;
            this.hideBonusScreen();
            
            // Dispatch event to resume game
            document.dispatchEvent(new CustomEvent('resumeGame'));
        }
    }

    skipBonus() {
        this.isActive = false;
        this.hideBonusScreen();
        
        // Dispatch event to resume game
        document.dispatchEvent(new CustomEvent('resumeGame'));
    }

    showBonusScreen() {
        // Hide game screen
        document.getElementById('game-container').classList.remove('active');
        
        // Show bonus screen
        this.bonusContainer.classList.add('active');
    }

    hideBonusScreen() {
        // Hide bonus screen
        this.bonusContainer.classList.remove('active');
        
        // Show game screen
        document.getElementById('game-container').classList.add('active');
    }

    // Method to create custom bonus questions during gameplay
    createCustomBonus(type, difficulty = 'normal') {
        const customQuestions = {
            multiplication: {
                easy: [
                    { question: "What is 6 × 4?", options: ["20", "24", "28", "22"], correct: 1, reward: 15 },
                    { question: "What is 7 × 3?", options: ["18", "21", "24", "19"], correct: 1, reward: 15 }
                ],
                normal: [
                    { question: "What is 9 × 8?", options: ["70", "72", "74", "68"], correct: 1, reward: 25 },
                    { question: "What is 12 × 7?", options: ["82", "84", "86", "80"], correct: 1, reward: 25 }
                ]
            },
            addition: {
                easy: [
                    { question: "What is 156 + 247?", options: ["403", "393", "413", "383"], correct: 0, reward: 20 },
                    { question: "What is 289 + 156?", options: ["435", "445", "425", "455"], correct: 1, reward: 20 }
                ],
                normal: [
                    { question: "What is 1,247 + 856?", options: ["2,103", "2,093", "2,113", "2,083"], correct: 0, reward: 30 },
                    { question: "What is 976 + 1,385?", options: ["2,361", "2,351", "2,371", "2,341"], correct: 0, reward: 30 }
                ]
            }
        };

        const questionSet = customQuestions[type]?.[difficulty] || customQuestions.multiplication.easy;
        return questionSet[Math.floor(Math.random() * questionSet.length)];
    }
}