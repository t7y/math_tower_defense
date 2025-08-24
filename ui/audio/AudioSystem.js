export class AudioSystem {
    constructor() {
        this.audioContext = null;
        this.sounds = new Map();
        this.musicGain = null;
        this.sfxGain = null;
        this.currentMusic = null;
        
        // Settings
        this.soundEnabled = true;
        this.musicEnabled = false;
        this.masterVolume = 0.7;
        this.musicVolume = 0.4;
        this.sfxVolume = 0.6;
        
        this.initializeAudio();
    }

    async initializeAudio() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            
            // Create gain nodes for volume control
            this.masterGain = this.audioContext.createGain();
            this.musicGain = this.audioContext.createGain();
            this.sfxGain = this.audioContext.createGain();
            
            // Connect gain nodes
            this.musicGain.connect(this.masterGain);
            this.sfxGain.connect(this.masterGain);
            this.masterGain.connect(this.audioContext.destination);
            
            // Set initial volumes
            this.updateVolumes();
            
            // Generate sound effects
            this.generateSounds();
            
            console.log('Audio system initialized');
        } catch (error) {
            console.warn('Audio not supported:', error);
        }
    }

    updateVolumes() {
        if (this.masterGain) this.masterGain.gain.value = this.masterVolume;
        if (this.musicGain) this.musicGain.gain.value = this.musicVolume;
        if (this.sfxGain) this.sfxGain.gain.value = this.sfxVolume;
    }

    generateSounds() {
        // Tower placement sound
        this.sounds.set('towerPlace', this.createToneSound(440, 0.1, 'sine'));
        
        // Tower shooting sounds
        this.sounds.set('basicShoot', this.createToneSound(800, 0.05, 'square'));
        this.sounds.set('iceShoot', this.createToneSound(600, 0.08, 'sine'));
        this.sounds.set('fireShoot', this.createToneSound(1000, 0.06, 'sawtooth'));
        
        // Enemy sounds
        this.sounds.set('enemyHit', this.createNoiseSound(0.05, 'hit'));
        this.sounds.set('enemyKill', this.createToneSound(200, 0.15, 'triangle'));
        this.sounds.set('enemyReachEnd', this.createToneSound(150, 0.3, 'sawtooth'));
        
        // UI sounds
        this.sounds.set('quizCorrect', this.createChordSound([523.25, 659.25, 783.99], 0.5));
        this.sounds.set('quizIncorrect', this.createToneSound(220, 0.4, 'sawtooth'));
        this.sounds.set('buttonClick', this.createToneSound(880, 0.05, 'square'));
        this.sounds.set('waveStart', this.createToneSound(660, 0.2, 'sine'));
        this.sounds.set('waveComplete', this.createChordSound([440, 554.37, 659.25], 0.6));
        
        // Achievement sound
        this.sounds.set('achievement', this.createChordSound([523.25, 659.25, 783.99, 1046.50], 0.8));
        
        // Game over sounds
        this.sounds.set('gameWin', this.createVictoryFanfare());
        this.sounds.set('gameOver', this.createToneSound(110, 1.0, 'sawtooth'));
        
        // Gold/coin sound
        this.sounds.set('goldEarn', this.createToneSound(1320, 0.1, 'sine'));
        
        // Dramatic countdown sounds
        this.sounds.set('countdownTick', this.createToneSound(800, 0.1, 'square'));
        this.sounds.set('countdownDramatic', this.createDramaticCountdown());
        this.sounds.set('countdownFinal', this.createFinalCountdown());
    }

    createToneSound(frequency, duration, type = 'sine') {
        return () => {
            if (!this.audioContext || !this.soundEnabled) return;
            
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(this.sfxGain);
            
            oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);
            oscillator.type = type;
            
            // Envelope
            gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
            gainNode.gain.linearRampToValueAtTime(0.3, this.audioContext.currentTime + 0.01);
            gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + duration);
            
            oscillator.start(this.audioContext.currentTime);
            oscillator.stop(this.audioContext.currentTime + duration);
        };
    }

    createChordSound(frequencies, duration) {
        return () => {
            if (!this.audioContext || !this.soundEnabled) return;
            
            frequencies.forEach((freq, index) => {
                setTimeout(() => {
                    const oscillator = this.audioContext.createOscillator();
                    const gainNode = this.audioContext.createGain();
                    
                    oscillator.connect(gainNode);
                    gainNode.connect(this.sfxGain);
                    
                    oscillator.frequency.setValueAtTime(freq, this.audioContext.currentTime);
                    oscillator.type = 'sine';
                    
                    gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
                    gainNode.gain.linearRampToValueAtTime(0.2, this.audioContext.currentTime + 0.01);
                    gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + duration);
                    
                    oscillator.start(this.audioContext.currentTime);
                    oscillator.stop(this.audioContext.currentTime + duration);
                }, index * 50);
            });
        };
    }

    createNoiseSound(duration, type = 'white') {
        return () => {
            if (!this.audioContext || !this.soundEnabled) return;
            
            const bufferSize = this.audioContext.sampleRate * duration;
            const noiseBuffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
            const output = noiseBuffer.getChannelData(0);
            
            for (let i = 0; i < bufferSize; i++) {
                output[i] = Math.random() * 2 - 1;
            }
            
            const whiteNoise = this.audioContext.createBufferSource();
            const gainNode = this.audioContext.createGain();
            const filter = this.audioContext.createBiquadFilter();
            
            whiteNoise.buffer = noiseBuffer;
            whiteNoise.connect(filter);
            filter.connect(gainNode);
            gainNode.connect(this.sfxGain);
            
            filter.type = 'highpass';
            filter.frequency.setValueAtTime(type === 'hit' ? 1000 : 300, this.audioContext.currentTime);
            
            gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + duration);
            
            whiteNoise.start(this.audioContext.currentTime);
            whiteNoise.stop(this.audioContext.currentTime + duration);
        };
    }

    createVictoryFanfare() {
        return () => {
            if (!this.audioContext || !this.soundEnabled) return;
            
            const notes = [523.25, 659.25, 783.99, 1046.50, 783.99, 1046.50, 1318.51];
            const rhythm = [0.2, 0.2, 0.2, 0.4, 0.2, 0.2, 0.6];
            
            let currentTime = 0;
            notes.forEach((freq, index) => {
                setTimeout(() => {
                    const oscillator = this.audioContext.createOscillator();
                    const gainNode = this.audioContext.createGain();
                    
                    oscillator.connect(gainNode);
                    gainNode.connect(this.sfxGain);
                    
                    oscillator.frequency.setValueAtTime(freq, this.audioContext.currentTime);
                    oscillator.type = 'triangle';
                    
                    gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
                    gainNode.gain.linearRampToValueAtTime(0.3, this.audioContext.currentTime + 0.01);
                    gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + rhythm[index]);
                    
                    oscillator.start(this.audioContext.currentTime);
                    oscillator.stop(this.audioContext.currentTime + rhythm[index]);
                }, currentTime * 1000);
                
                currentTime += rhythm[index];
            });
        };
    }

    playSound(soundName) {
        if (!this.soundEnabled || !this.audioContext) return;
        
        // Resume audio context if needed (browser policy)
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
        
        const sound = this.sounds.get(soundName);
        if (sound) {
            try {
                sound();
            } catch (error) {
                console.warn('Error playing sound:', soundName, error);
            }
        } else {
            console.warn('Sound not found:', soundName);
        }
    }

    playBackgroundMusic() {
        if (!this.musicEnabled || !this.audioContext || this.currentMusic) return;
        
        // Simple background music loop
        this.currentMusic = this.createBackgroundMusic();
        this.currentMusic();
    }

    stopBackgroundMusic() {
        if (this.currentMusic) {
            this.currentMusic = null;
        }
    }

    createBackgroundMusic() {
        const musicLoop = () => {
            if (!this.musicEnabled || !this.audioContext) return;
            
            // Simple melody pattern
            const melody = [440, 493.88, 523.25, 587.33, 523.25, 493.88, 440, 392];
            const bass = [220, 220, 261.63, 261.63, 196, 196, 220, 220];
            
            melody.forEach((freq, index) => {
                setTimeout(() => {
                    if (!this.currentMusic) return;
                    
                    // Melody
                    const melodyOsc = this.audioContext.createOscillator();
                    const melodyGain = this.audioContext.createGain();
                    
                    melodyOsc.connect(melodyGain);
                    melodyGain.connect(this.musicGain);
                    
                    melodyOsc.frequency.setValueAtTime(freq, this.audioContext.currentTime);
                    melodyOsc.type = 'sine';
                    
                    melodyGain.gain.setValueAtTime(0, this.audioContext.currentTime);
                    melodyGain.gain.linearRampToValueAtTime(0.1, this.audioContext.currentTime + 0.1);
                    melodyGain.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.8);
                    
                    melodyOsc.start(this.audioContext.currentTime);
                    melodyOsc.stop(this.audioContext.currentTime + 0.8);
                    
                    // Bass
                    const bassOsc = this.audioContext.createOscillator();
                    const bassGain = this.audioContext.createGain();
                    
                    bassOsc.connect(bassGain);
                    bassGain.connect(this.musicGain);
                    
                    bassOsc.frequency.setValueAtTime(bass[index], this.audioContext.currentTime);
                    bassOsc.type = 'triangle';
                    
                    bassGain.gain.setValueAtTime(0, this.audioContext.currentTime);
                    bassGain.gain.linearRampToValueAtTime(0.05, this.audioContext.currentTime + 0.1);
                    bassGain.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.8);
                    
                    bassOsc.start(this.audioContext.currentTime);
                    bassOsc.stop(this.audioContext.currentTime + 0.8);
                    
                }, index * 800);
            });
            
            // Loop the music
            if (this.currentMusic) {
                setTimeout(() => {
                    if (this.currentMusic) musicLoop();
                }, melody.length * 800);
            }
        };
        
        return musicLoop;
    }

    createDramaticCountdown() {
        return () => {
            if (!this.audioContext || !this.soundEnabled) return;
            
            // Create a deep, resonant countdown sound
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(this.sfxGain);
            
            oscillator.frequency.setValueAtTime(200, this.audioContext.currentTime);
            oscillator.frequency.exponentialRampToValueAtTime(150, this.audioContext.currentTime + 0.3);
            oscillator.type = 'sawtooth';
            
            gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
            gainNode.gain.linearRampToValueAtTime(0.4, this.audioContext.currentTime + 0.05);
            gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.4);
            
            oscillator.start(this.audioContext.currentTime);
            oscillator.stop(this.audioContext.currentTime + 0.4);
        };
    }

    createFinalCountdown() {
        return () => {
            if (!this.audioContext || !this.soundEnabled) return;
            
            // Create an urgent, high-pitched countdown sound
            const oscillator1 = this.audioContext.createOscillator();
            const oscillator2 = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            oscillator1.connect(gainNode);
            oscillator2.connect(gainNode);
            gainNode.connect(this.sfxGain);
            
            // Two frequencies for richer sound
            oscillator1.frequency.setValueAtTime(1000, this.audioContext.currentTime);
            oscillator2.frequency.setValueAtTime(1500, this.audioContext.currentTime);
            oscillator1.type = 'square';
            oscillator2.type = 'triangle';
            
            gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
            gainNode.gain.linearRampToValueAtTime(0.3, this.audioContext.currentTime + 0.01);
            gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.2);
            
            oscillator1.start(this.audioContext.currentTime);
            oscillator2.start(this.audioContext.currentTime);
            oscillator1.stop(this.audioContext.currentTime + 0.2);
            oscillator2.stop(this.audioContext.currentTime + 0.2);
        };
    }

    setSoundEnabled(enabled) {
        this.soundEnabled = enabled;
    }

    setMusicEnabled(enabled) {
        this.musicEnabled = enabled;
        if (!enabled) {
            this.stopBackgroundMusic();
        } else {
            this.playBackgroundMusic();
        }
    }

    setMasterVolume(volume) {
        this.masterVolume = Math.max(0, Math.min(1, volume));
        this.updateVolumes();
    }

    setMusicVolume(volume) {
        this.musicVolume = Math.max(0, Math.min(1, volume));
        this.updateVolumes();
    }

    setSfxVolume(volume) {
        this.sfxVolume = Math.max(0, Math.min(1, volume));
        this.updateVolumes();
    }

    // Utility method to handle user interaction requirement
    async enableAudio() {
        if (this.audioContext && this.audioContext.state === 'suspended') {
            await this.audioContext.resume();
        }
    }
}