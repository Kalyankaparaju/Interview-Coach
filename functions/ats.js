
// A simple list of common tech skills.
const KNOWN_SKILLS = new Set([
    'javascript', 'typescript', 'react', 'vue', 'angular', 'nextjs', 'nodejs',
    'python', 'django', 'flask', 'java', 'spring', 'go', 'golang', 'c++', 'c#',
    'ruby', 'rails', 'php', 'laravel', 'swift', 'kotlin', 'aws', 'gcp', 'azure',
    'docker', 'kubernetes', 'k8s', 'sql', 'mysql', 'postgresql', 'nosql',
    'mongodb', 'redis', 'kafka', 'rabbitmq', 'airflow', 'spark', 'hadoop',
    'terraform', 'ansible', 'ci/cd', 'git', 'rest', 'graphql', 'html', 'css',
    'sass', 'less', 'webpack', 'babel', 'jest', 'mocha', 'unreal', 'unity'
]);

const STOPWORDS = new Set([
    'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and',
    'any', 'are', 'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below',
    'between', 'both', 'but', 'by', 'can', 'did', 'do', 'does', 'doing', 'don',
    'down', 'during', 'each', 'few', 'for', 'from', 'further', 'had', 'has',
    'have', 'having', 'he', 'her', 'here', 'hers', 'herself', 'him', 'himself',
implements', 'implementation', 'implemented', 'with', 'using', 'based', 'on', 'in', 'of', 'to', 'for', 'the'
]);

const tokenize = (text) => {
    if (!text) return new Set();
    return new Set(
        text.toLowerCase()
            .split(/[\s,.;:()\[\]{}]+/)
            .filter(word => word && word.length > 1 && !STOPWORDS.has(word))
    );
};

const getJaccardOverlap = (set1, set2) => {
    if (!set1.size && !set2.size) return 0.5; // Neutral score if no text
    if (!set1.size || !set2.size) return 0;

    const intersection = new Set([...set1].filter(x => set2.has(x)));
    const union = new Set([...set1, ...set2]);
    return intersection.size / union.size;
};

const extractSkills = (tokens) => {
    return new Set([...tokens].filter(token => KNOWN_SKILLS.has(token)));
};

const getSkillMatch = (jdSkills, resumeSkills) => {
    if (!jdSkills.size) return 1.0; // If JD lists no skills, it's a perfect match
    if (!resumeSkills.size) return 0;
    const matched = new Set([...jdSkills].filter(skill => resumeSkills.has(skill)));
    return matched.size / jdSkills.size;
};

const getTitleMatch = (jdText) => {
    const titleRegex = /(software|backend|frontend|full-stack|data|ml|machine learning|sde|sdet)/i;
    return titleRegex.test(jdText) ? 1.0 : 0.4;
};

const getExperienceMatch = (jdText, resumeText) => {
    const expRegex = /(\d{1,2})\+?\s*years?/i;
    const jdMatch = jdText.match(expRegex);
    const resumeMatch = resumeText.match(expRegex);

    const jdYears = jdMatch ? parseInt(jdMatch[1], 10) : null;
    const resumeYears = resumeMatch ? parseInt(resumeMatch[1], 10) : null;

    if (jdYears === null) return 0.7; // No specific requirement, neutral score
    if (resumeYears === null) return 0.3; // Requirement exists, but none found in resume

    // If resume years are greater than or equal to JD years, it's a perfect match.
    if (resumeYears >= jdYears) return 1.0;
    
    // Otherwise, score based on proximity.
    const diff = jdYears - resumeYears;
    return Math.max(0, 1.0 - diff / 10); // Gradually penalize difference
};


export const analyze = (jd, resume) => {
    const jdTokens = tokenize(jd);
    const resumeTokens = tokenize(resume);

    const jdSkills = extractSkills(jdTokens);
    const resumeSkills = extractSkills(resumeTokens);

    const weights = { keywords: 0.4, skills: 0.3, title: 0.15, experience: 0.15 };
    const components = {
        keywordOverlap: getJaccardOverlap(jdTokens, resumeTokens),
        skillMatch: getSkillMatch(jdSkills, resumeSkills),
        titleMatch: getTitleMatch(jd),
        expMatch: getExperienceMatch(jd, resume)
    };

    const score = (
        components.keywordOverlap * weights.keywords +
        components.skillMatch * weights.skills +
        components.titleMatch * weights.title +
        components.expMatch * weights.experience
    ) * 100;
    
    const matchedSkills = [...jdSkills].filter(skill => resumeSkills.has(skill));
    const missingSkills = [...jdSkills].filter(skill => !resumeSkills.has(skill));

    return {
        score: Math.round(score),
        weights,
        components,
        skills: {
            fromJD: [...jdSkills],
            fromResume: [...resumeSkills],
            match: matchedSkills,
            missing: missingSkills
        }
    };
};
