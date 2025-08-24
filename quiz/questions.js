// Grade 4 Math Questions Database
export const mathQuestions = [
    // Addition & Subtraction
    {
        question: "What is 247 + 156?",
        options: ["403", "393", "413", "383"],
        correct: 0,
        type: "addition",
        explanation: "247 + 156 = 403"
    },
    {
        question: "Sarah had 324 stickers. She gave away 157 stickers. How many stickers does she have left?",
        options: ["167", "177", "157", "187"],
        correct: 0,
        type: "subtraction",
        explanation: "324 - 157 = 167 stickers"
    },
    
    // Multiplication & Division
    {
        question: "What is 8 × 7?",
        options: ["54", "56", "64", "48"],
        correct: 1,
        type: "multiplication",
        explanation: "8 × 7 = 56"
    },
    {
        question: "If 63 candies are shared equally among 9 children, how many candies does each child get?",
        options: ["6", "7", "8", "9"],
        correct: 1,
        type: "division",
        explanation: "63 ÷ 9 = 7 candies each"
    },
    
    // Fractions
    {
        question: "Which fraction is equivalent to 1/2?",
        options: ["2/3", "3/6", "1/4", "2/5"],
        correct: 1,
        type: "fractions",
        explanation: "3/6 = 1/2 (both equal one half)"
    },
    {
        question: "Tom ate 3/8 of a pizza. What fraction of the pizza is left?",
        options: ["5/8", "4/8", "6/8", "2/8"],
        correct: 0,
        type: "fractions",
        explanation: "1 - 3/8 = 8/8 - 3/8 = 5/8"
    },
    
    // Geometry
    {
        question: "How many sides does a pentagon have?",
        options: ["4", "5", "6", "7"],
        correct: 1,
        type: "geometry",
        explanation: "A pentagon has 5 sides"
    },
    {
        question: "What is the perimeter of a rectangle that is 6 cm long and 4 cm wide?",
        options: ["20 cm", "24 cm", "10 cm", "18 cm"],
        correct: 0,
        type: "geometry",
        explanation: "Perimeter = 2 × (6 + 4) = 2 × 10 = 20 cm"
    },
    
    // Word Problems
    {
        question: "A library has 4 shelves. Each shelf has 25 books. How many books are there in total?",
        options: ["100", "120", "90", "110"],
        correct: 0,
        type: "word_problem",
        explanation: "4 × 25 = 100 books"
    },
    {
        question: "Maya saves $15 each week. How much money will she have saved after 6 weeks?",
        options: ["$80", "$90", "$85", "$95"],
        correct: 1,
        type: "word_problem",
        explanation: "15 × 6 = $90"
    }
];

// Bonus questions for between waves
export const bonusQuestions = [
    {
        question: "Quick! What is 6 × 9?",
        options: ["52", "54", "56", "58"],
        correct: 1,
        reward: 25
    },
    {
        question: "If you have 3/4 of 20 coins, how many coins do you have?",
        options: ["15", "12", "18", "16"],
        correct: 0,
        reward: 30
    },
    {
        question: "What is 144 ÷ 12?",
        options: ["11", "12", "13", "14"],
        correct: 1,
        reward: 20
    },
    {
        question: "A square has a perimeter of 28 cm. What is the length of one side?",
        options: ["6 cm", "7 cm", "8 cm", "9 cm"],
        correct: 1,
        reward: 35
    },
    {
        question: "What is 450 - 186?",
        options: ["264", "274", "254", "244"],
        correct: 0,
        reward: 25
    }
];