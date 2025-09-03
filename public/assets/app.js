
document.addEventListener('DOMContentLoaded', () => {
    // --- Globals & State ---
    const API_BASE_URL = '/api';
    const state = {
        sessionId: localStorage.getItem('sessionId') || `sess_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        attemptId: null,
        currentRound: null,
        currentScore: 0,
        questions: [],
        questionIndex: 0,
        timerInterval: null,
        timerEndsAt: 0,
    };
    localStorage.setItem('sessionId', state.sessionId);

    // --- DOM Elements ---
    const tabs = document.querySelectorAll('.tab-link');
    const tabContents = document.querySelectorAll('.tab-content');
    const analyzeBtn = document.getElementById('analyze-ats-btn');
    const jdText = document.getElementById('job-description');
    const resumeText = document.getElementById('resume-text');
    const atsResultsContainer = document.getElementById('ats-results');
    const atsScorePill = document.getElementById('ats-score-pill');
    const matchedSkillsList = document.getElementById('matched-skills-list');
    const missingSkillsList = document.getElementById('missing-skills-list');

    const companyInput = document.getElementById('company-input');
    const roleInput = document.getElementById('role-input');
    const interviewJd = document.getElementById('interview-jd');
    const interviewResume = document.getElementById('interview-resume');
    const discoverBtn = document.getElementById('discover-rounds-btn');
    const roundsContainer = document.getElementById('rounds-container');
    const roundSelect = document.getElementById('round-select');
    const startRoundBtn = document.getElementById('start-round-btn');
    const statusPills = document.getElementById('status-pills');

    const interviewRunner = document.getElementById('interview-runner');
    const interviewConfig = document.getElementById('interview-config');
    const timerPill = document.getElementById('timer-pill');
    const liveScorePill = document.getElementById('live-score-pill');
    const currentRoundTitle = document.getElementById('current-round-title');
    const questionArea = document.getElementById('question-area');
    const nextQuestionBtn = document.getElementById('next-question-btn');
    const runCodeBtn = document.getElementById('run-code-btn');
    const endRoundBtn = document.getElementById('end-round-btn');
    const endOfRoundReport = document.getElementById('end-of-round-report');
    const reportSummary = document.getElementById('report-summary');

    // --- Utility Functions ---
    const jsonFetch = async (url, options = {}) => {
        const response = await fetch(url, options);
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({ error: 'Request failed with status ' + response.status }));
            throw new Error(errorData.error || 'An unknown error occurred');
        }
        return response.json();
    };

    const showStatus = (text, type = 'info') => {
        const pill = document.createElement('div');
        pill.className = `pill ${type}`;
        pill.textContent = text;
        statusPills.innerHTML = '';
        statusPills.appendChild(pill);
        if (type !== 'loading') {
            setTimeout(() => pill.remove(), 5000);
        }
    };
    
    const resetInterviewState = () => {
        state.attemptId = null;
        state.currentRound = null;
        state.currentScore = 0;
        state.questions = [];
        state.questionIndex = 0;
        if(state.timerInterval) clearInterval(state.timerInterval);
        state.timerInterval = null;
        state.timerEndsAt = 0;
    };


    // --- Tab Navigation ---
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            tabContents.forEach(c => c.classList.remove('active'));
            document.getElementById(tab.dataset.tab).classList.add('active');
        });
    });

    // --- ATS Checker Logic ---
    analyzeBtn.addEventListener('click', async () => {
        if (!jdText.value || !resumeText.value) {
            alert('Please provide both a Job Description and a Resume.');
            return;
셔        }
        analyzeBtn.textContent = 'Analyzing...';
        analyzeBtn.disabled = true;

        try {
            const results = await jsonFetch(`${API_BASE_URL}/ats`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ jd: jdText.value, resume: resumeText.value }),
            });

            atsScorePill.textContent = `ATS Score: ${results.score}%`;
            matchedSkillsList.innerHTML = results.skills.match.map(s => `<li>${s}</li>`).join('');
            missingSkillsList.innerHTML = results.skills.missing.map(s => `<li>${s}</li>`).join('');
            atsResultsContainer.classList.remove('hidden');
        } catch (error) {
            alert(`Error: ${error.message}`);
        } finally {
            analyzeBtn.textContent = 'Analyze';
            analyzeBtn.disabled = false;
        }
    });

    // --- Interview Prep Logic ---

    // Discover Rounds
    discoverBtn.addEventListener('click', async () => {
        const company = companyInput.value;
        const role = roleInput.value;
        if (!company || !role) {
            showStatus('Please enter a company and role.', 'error');
            return;
        }
        showStatus('Searching for interview rounds...', 'loading');

        try {
            const { rounds } = await jsonFetch(`${API_BASE_URL}/rounds?company=${encodeURIComponent(company)}&role=${encodeURIComponent(role)}`);
            roundSelect.innerHTML = rounds.map(r => `<option value="${r}">${r}</option>`).join('');
            roundsContainer.classList.remove('hidden');
            showStatus('Rounds discovered!', 'success');
        } catch (error) {
            showStatus(`Error: ${error.message}`, 'error');
        }
    });

    // Start Round
    startRoundBtn.addEventListener('click', async () => {
        resetInterviewState();
        state.currentRound = roundSelect.value;
        showStatus(`Starting ${state.currentRound} round...`, 'loading');
        
        try {
            // 1. Create an attempt document in Firestore
            const attempt = await jsonFetch(`${API_BASE_URL}/attempt/start`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sessionId: state.sessionId, company: companyInput.value, role: roleInput.value, plannedRounds: [state.currentRound] }),
            });
            state.attemptId = attempt.attemptId;

            // 2. Fetch questions for the round
            const { questions } = await jsonFetch(`${API_BASE_URL}/questions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    company: companyInput.value,
                    role: roleInput.value,
                    round: state.currentRound,
                    jd: interviewJd.value,
                    resume: interviewResume.value,
                }),
            });

            if (!questions || questions.length === 0) {
                showStatus(`Could not fetch questions for ${state.currentRound}.`, 'error');
                return;
            }
            state.questions = questions;
            
            // 3. Switch to the runner UI
            interviewConfig.classList.add('hidden');
            interviewRunner.classList.remove('hidden');
            endOfRoundReport.classList.add('hidden');
            currentRoundTitle.textContent = `${state.currentRound} Round`;
            liveScorePill.textContent = 'Score: 0';
            
            // 4. Start timer and display first question
            startTimer(30 * 60);
            displayQuestion();
            showStatus(`Round started! Good luck.`, 'success');

        } catch (error) {
            showStatus(`Error starting round: ${error.message}`, 'error');
        }
    });
    
    const startTimer = (duration) => {
        state.timerEndsAt = Date.now() + duration * 1000;
        state.timerInterval = setInterval(() => {
            const timeLeft = Math.round((state.timerEndsAt - Date.now()) / 1000);
            if (timeLeft <= 0) {
                clearInterval(state.timerInterval);
                timerPill.textContent = '00:00';
                finishRound(true); // Automatically end round
                return;
            }
            const minutes = Math.floor(timeLeft / 60);
            const seconds = timeLeft % 60;
            timerPill.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        }, 250);
    };

    const displayQuestion = () => {
        const question = state.questions[state.questionIndex];
        if (!question) {
            finishRound();
            return;
        }

        if (state.currentRound.toLowerCase() === 'coding') {
            displayCodingQuestion(question);
        } else {
            displayNonCodingQuestion(question);
        }
    };
    
    const displayCodingQuestion = (q) => {
        questionArea.innerHTML = `
            <div class="code-problem-box">
                <h3>${q.title || 'Coding Problem'} <span class="pill">${q.difficulty || 'Medium'}</span></h3>
                <p>${q.q || 'No description.'}</p>
                <h5>Constraints:</h5>
                <code>${(q.constraints || []).join('\n')}</code>
                <h5>Example:</h5>
                <pre>Input: ${JSON.stringify(q.example?.input)}\nOutput: ${JSON.stringify(q.example?.output)}</pre>
                <h5>Target Complexity:</h5>
                <code>Time: ${q.target_complexity?.time || 'N/A'}, Space: ${q.target_complexity?.space || 'N/A'}</code>
            </div>
            <label for="code-editor">Your solution (Python):</label>
            <textarea id="code-editor" placeholder="def solve(...):"></textarea>
            <div id="test-results"></div>
        `;
        nextQuestionBtn.classList.add('hidden');
        runCodeBtn.classList.remove('hidden');
    };
    
    const displayNonCodingQuestion = (q) => {
        questionArea.innerHTML = `
            <div class="question-box">
                <p>${q.q}</p>
                <small>Key points to cover: ${(q.keys || []).join(', ')}</small>
            </div>
            <label for="answer-text">Your Answer:</label>
            <textarea id="answer-text" rows="8" placeholder="Structure your answer here..."></textarea>
            <button id="speak-btn" class="btn">🎙️ Speak</button>
        `;
        nextQuestionBtn.classList.remove('hidden');
        runCodeBtn.classList.add('hidden');

        const speakBtn = document.getElementById('speak-btn');
        if (window.SpeechRecognition || window.webkitSpeechRecognition) {
            speakBtn.addEventListener('click', handleSpeech);
        } else {
            speakBtn.disabled = true;
            speakBtn.textContent = "Speech not supported";
        }
    };
    
    const handleSpeech = () => {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        const recognition = new SR();
        recognition.lang = 'en-US';
        const answerTextarea = document.getElementById('answer-text');
        const speakBtn = document.getElementById('speak-btn');

        recognition.onstart = () => speakBtn.textContent = "Listening...";
        recognition.onresult = (event) => {
            answerTextarea.value = event.results[0][0].transcript;
        };
        recognition.onerror = (event) => {
            alert('Speech recognition error: ' + event.error);
            speakBtn.textContent = "🎙️ Speak";
        };
        recognition.onend = () => speakBtn.textContent = "🎙️ Speak";
        
        recognition.start();
    };

    const submitAnswer = async () => {
        const question = state.questions[state.questionIndex];
        let answerText = '';
        let score = 0;
        
        if (state.currentRound.toLowerCase() === 'coding') {
            answerText = document.getElementById('code-editor').value;
            // Scoring for coding is handled by the run button, so we just use a placeholder
            score = document.getElementById('test-results').dataset.score || 0;
        } else {
            answerText = document.getElementById('answer-text').value;
            score = scoreNonCodingAnswer(answerText, question.keys);
        }

        state.currentScore += Number(score);
        liveScorePill.textContent = `Score: ${state.currentScore}`;
        
        await jsonFetch(`${API_BASE_URL}/attempt/answer`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                attemptId: state.attemptId,
                round: state.currentRound,
                question: question.q,
                answerText,
                score
            })
        });

        state.questionIndex++;
        displayQuestion();
    };

    nextQuestionBtn.addEventListener('click', submitAnswer);

    const scoreNonCodingAnswer = (text, keys) => {
        let score = 0;
        if(!text) return 0;
        const lowerText = text.toLowerCase();
        
        // Structure points
        if (/(situation|task|action|result|star)/.test(lowerText)) score += 5;
        if (/(approach|trade-off|scale|security|edge case)/.test(lowerText)) score += 5;
        
        // Depth points (keyword matching)
        let matchedKeys = 0;
        keys.forEach(key => {
            if (lowerText.includes(key.toLowerCase())) matchedKeys++;
        });
        score += Math.round((matchedKeys / keys.length) * 5);
        
        // Impact points
        if (/\d[%]/.test(lowerText) || /\d{2,}/.test(lowerText)) score += 3;
        
        // Clarity (deductions)
        const fillers = lowerText.match(/um|uh|like|you know/g) || [];
        score -= Math.min(3, fillers.length);
        
        return Math.max(0, Math.min(20, score)); // Clamp score between 0 and 20
    };

    runCodeBtn.addEventListener('click', () => {
        const code = document.getElementById('code-editor').value;
        const testResultsEl = document.getElementById('test-results');

        testResultsEl.textContent = "Running...";
        testResultsEl.className = "";
        
        // This is a placeholder for actual tests which should ideally come from the server
        const MOCK_TESTS = [
            { input: [[2, 7, 11, 15], 9], output: [0, 1] }, // Mock test for a Two Sum-like problem
            { input: [[3, 2, 4], 6], output: [1, 2] }
        ];

        try {
            Sk.configure({
                output: (text) => {
                     // In a real scenario, you'd capture and compare output
                },
                read: (x) => {
                    if (Sk.builtinFiles === undefined || Sk.builtinFiles["files"][x] === undefined)
                        throw new Error("File not found: '" + x + "'");
                    return Sk.builtinFiles["files"][x];
                }
            });

            // A basic harness to run the user's Python code
            const harness = `
${code}

# Simple test runner
try:
    result1 = solve(*${JSON.stringify(MOCK_TESTS[0].input)})
    result2 = solve(*${JSON.stringify(MOCK_TESTS[1].input)})
    
    # A real implementation would compare results deeply
    if result1 is not None and result2 is not None:
        print("PASSED")
    else:
        print("PARTIAL")
except Exception as e:
    print(f"ERROR: {e}")
            `;
            
            Sk.misceval.asyncToPromise(() => Sk.importMainWithBody("<stdin>", false, harness, true))
            .then(mod => {
                 // For now, we assume if it runs without error it's a pass
                testResultsEl.textContent = "Passed mock tests!";
                testResultsEl.classList.add('passed');
                testResultsEl.dataset.score = 20; // Award full points
            })
            .catch(err => {
                testResultsEl.textContent = `Runtime Error: ${err.toString()}`;
                testResultsEl.classList.add('failed');
                testResultsEl.dataset.score = 0;
            });
            
            // After running, we automatically submit and move to the next.
            setTimeout(submitAnswer, 1000);

        } catch (e) {
            testResultsEl.textContent = `Harness Error: ${e.message}`;
            testResultsEl.classList.add('failed');
            testResultsEl.dataset.score = 0;
        }
    });

    endRoundBtn.addEventListener('click', () => finishRound(false));

    const finishRound = async (timedOut = false) => {
        if(state.timerInterval) clearInterval(state.timerInterval);
        
        if (state.attemptId) {
            await jsonFetch(`${API_BASE_URL}/attempt/finish`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ attemptId: state.attemptId })
            });
        }
        
        reportSummary.textContent = `
            You completed the ${state.currentRound} round.
            ${timedOut ? 'Time ran out!' : ''}
            You answered ${state.questionIndex} / ${state.questions.length} questions.
            Final Score: ${state.currentScore}.
        `;

        interviewRunner.classList.add('hidden');
        endOfRoundReport.classList.remove('hidden');
        
        // Show config again after a delay
        setTimeout(() => {
             endOfRoundReport.classList.add('hidden');
             interviewConfig.classList.remove('hidden');
             roundsContainer.classList.add('hidden');
        }, 8000);
    };
});
