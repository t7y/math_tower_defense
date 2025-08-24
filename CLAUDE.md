# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a math tower defense game designed for grade 4 students. The game consists of two main phases:
1. **Math Quiz Phase**: 10 curriculum-aligned grade 4 math questions that must be completed to unlock the game
2. **Tower Defense Phase**: A tower defense game with educational math elements integrated throughout gameplay

## Architecture

### Core Modules
- **Quiz System** (`quiz/`): Handles the initial math assessment with grade 4 questions
- **Game Engine** (`game/`): Canvas-based tower defense gameplay mechanics
- **Math Integration** (`math/`): Educational content woven into gameplay (bonus problems, math-based mechanics)
- **Progress Tracking** (`progress/`): Local storage system for tracking student performance and unlocks
- **UI Components** (`ui/`): Shared interface elements and responsive design components

### Game Flow
1. Student completes 10 grade 4 math questions (arithmetic, fractions, geometry, word problems)
2. Performance determines initial game unlocks (towers, abilities, difficulty modes)
3. Tower defense gameplay with math bonus problems between waves
4. Progress persists locally for continued play sessions

### Educational Integration
- Math questions are curriculum-aligned to grade 4 standards
- Game mechanics incorporate mathematical concepts (resource management, strategic thinking)
- Bonus problems appear between tower defense waves
- Encouraging feedback system provides positive reinforcement
- Performance tracking helps identify learning areas

## Technical Implementation

### Frontend Structure
- **HTML**: Single-page application with modular sections
- **CSS**: Responsive design with age-appropriate visual themes
- **JavaScript**: Canvas-based game engine with ES6 modules
- **Local Storage**: Progress persistence without external dependencies

### Key Technical Requirements
- Canvas-based rendering for smooth tower defense gameplay
- Responsive design for various screen sizes
- Modular code organization for maintainability
- Local storage for progress tracking
- Performance optimization for smooth gameplay

## Development Guidelines

### Code Organization
- Use ES6 modules for clear separation of concerns
- Implement canvas-based rendering for game visuals
- Structure educational content as data-driven modules
- Maintain responsive design principles throughout

### Educational Content Standards
- Align math questions with grade 4 curriculum standards
- Ensure age-appropriate difficulty progression
- Integrate learning objectives into game mechanics
- Provide constructive feedback for both correct and incorrect responses

### Game Balance
- Performance-based unlock system motivates learning
- Tower defense difficulty scales appropriately for target age
- Math integration enhances rather than interrupts gameplay flow
- Progress system encourages continued engagement

## Future Enhancements
The modular structure supports potential additions like:
- Additional grade levels
- Multiplayer functionality  
- Teacher dashboard integration
- Extended curriculum topics