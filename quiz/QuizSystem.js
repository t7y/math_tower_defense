import { mathQuestions } from './questions.js';
import { ProgressTracker } from '../progress/ProgressTracker.js';

export class QuizSystem {
    constructor(audioSystem = null) {
        this.questions = [...mathQuestions];
        this.currentQuestionIndex = 0;
        this.score = 0;
        this.answers = [];
        this.progressTracker = new ProgressTracker();
        this.audioSystem = audioSystem;
        
        this.initializeElements();
        this.attachEventListeners();
    }

    initializeElements() {
        this.questionDisplay = document.getElementById('question-display');
        this.answerOptions = document.getElementById('answer-options');
        this.feedback = document.getElementById('feedback');
        this.nextButton = document.getElementById('next-question');
        this.progressBar = document.getElementById('quiz-progress');
        this.questionCounter = document.getElementById('question-counter');
    }

    attachEventListeners() {
        this.nextButton.addEventListener('click', () => this.nextQuestion());
        
        // Skip quiz button for testing
        const skipButton = document.getElementById('skip-quiz');
        if (skipButton) {
            skipButton.addEventListener('click', () => this.skipQuiz());
        }
    }

    start() {
        this.shuffleQuestions();
        // Limit to first 5 questions
        this.questions = this.questions.slice(0, 5);
        this.currentQuestionIndex = 0;
        this.score = 0;
        this.answers = [];
        this.displayQuestion();
    }

    shuffleQuestions() {
        for (let i = this.questions.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.questions[i], this.questions[j]] = [this.questions[j], this.questions[i]];
        }
    }

    displayQuestion() {
        const question = this.questions[this.currentQuestionIndex];
        
        this.questionDisplay.innerHTML = `
            <h3>${question.question}</h3>
        `;

        this.answerOptions.innerHTML = question.options.map((option, index) => `
            <button class="option-btn" data-index="${index}">
                ${option}
            </button>
        `).join('');

        // Update progress
        this.updateProgress();
        
        // Hide feedback and next button
        this.feedback.classList.add('hidden');
        this.nextButton.classList.add('hidden');

        // Attach option click listeners
        this.answerOptions.querySelectorAll('.option-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                if (this.audioSystem) this.audioSystem.playSound('buttonClick');
                this.selectAnswer(parseInt(e.target.dataset.index));
            });
        });
    }

    selectAnswer(selectedIndex) {
        const question = this.questions[this.currentQuestionIndex];
        const isCorrect = selectedIndex === question.correct;
        
        // Record answer
        this.answers.push({
            question: question.question,
            selected: selectedIndex,
            correct: question.correct,
            isCorrect
        });

        if (isCorrect) {
            this.score++;
            if (this.audioSystem) this.audioSystem.playSound('quizCorrect');
        } else {
            if (this.audioSystem) this.audioSystem.playSound('quizIncorrect');
        }

        // Show feedback
        this.showFeedback(isCorrect, question.explanation);
        
        // Disable option buttons
        this.answerOptions.querySelectorAll('.option-btn').forEach(btn => {
            btn.disabled = true;
            if (parseInt(btn.dataset.index) === question.correct) {
                btn.classList.add('correct');
            } else if (parseInt(btn.dataset.index) === selectedIndex && !isCorrect) {
                btn.classList.add('incorrect');
            }
        });

        // Show next button or finish quiz
        if (this.currentQuestionIndex < this.questions.length - 1) {
            this.nextButton.textContent = 'Next Question';
            this.nextButton.classList.remove('hidden');
        } else {
            this.nextButton.textContent = 'View Results';
            this.nextButton.classList.remove('hidden');
        }
    }

    showFeedback(isCorrect, explanation) {
        this.feedback.innerHTML = `
            <div class="feedback-content ${isCorrect ? 'correct' : 'incorrect'}">
                <h4>${isCorrect ? '🎉 Correct!' : '💡 Not quite right'}</h4>
                <p>${explanation}</p>
                ${isCorrect ? '<p>Great job! Keep it up! 🌟</p>' : '<p>No worries, you\'re learning! 📚</p>'}
            </div>
        `;
        this.feedback.classList.remove('hidden');
    }

    nextQuestion() {
        if (this.currentQuestionIndex < this.questions.length - 1) {
            this.currentQuestionIndex++;
            this.displayQuestion();
        } else {
            this.finishQuiz();
        }
    }

    updateProgress() {
        const progress = ((this.currentQuestionIndex + 1) / this.questions.length) * 100;
        this.progressBar.style.width = `${progress}%`;
        this.questionCounter.textContent = `Question ${this.currentQuestionIndex + 1} of ${this.questions.length}`;
    }

    finishQuiz() {
        const percentage = Math.round((this.score / this.questions.length) * 100);
        const performance = this.calculatePerformance(percentage);
        
        // Save results
        this.progressTracker.saveQuizResults({
            score: this.score,
            total: this.questions.length,
            percentage,
            performance,
            answers: this.answers,
            completedAt: new Date()
        });

        // Dispatch quiz complete event
        document.dispatchEvent(new CustomEvent('quizComplete', {
            detail: { 
                score: this.score, 
                total: this.questions.length, 
                percentage,
                performance,
                unlocks: this.determineUnlocks(performance)
            }
        }));
    }

    calculatePerformance(percentage) {
        if (percentage >= 90) return 'excellent';
        if (percentage >= 80) return 'great';
        if (percentage >= 70) return 'good';
        if (percentage >= 60) return 'fair';
        return 'needs-practice';
    }

    determineUnlocks(performance) {
        const unlocks = {
            towers: ['basic', 'ice'], // Start with basic and ice towers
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

    skipQuiz() {
        // Simulate excellent performance for testing
        const mockResults = {
            score: 5,
            total: 5,
            percentage: 100,
            performance: 'excellent',
            answers: [],
            completedAt: new Date()
        };

        // Save mock results
        this.progressTracker.saveQuizResults(mockResults);

        // Dispatch quiz complete event with full unlocks
        document.dispatchEvent(new CustomEvent('quizComplete', {
            detail: { 
                score: 5, 
                total: 5, 
                percentage: 100,
                performance: 'excellent',
                unlocks: this.determineUnlocks('excellent')
            }
        }));
    }
}