
import fetch from 'node-fetch';

const FALLBACK_ROUNDS = ["Coding", "Technical", "System Design", "Behavioral", "HR"];

const ROUND_REGEX = {
    "Coding": /Coding|Online Assessment|Hackerrank|Leetcode|DSA/i,
    "Technical": /Technical|Hiring Manager|HM/i,
    "System Design": /System Design|Architecture/i,
    "Behavioral": /Behavioral|BBI/i,
    "Leadership Principles": /Leadership Principles|LP|Bar Raiser/i,
    "HR": /HR|Recruiter/i,
    "Pair Programming": /Pair Programming|Pairing/i,
    "Take-Home": /Take-Home|Assignment/i,
};

// Simple HTML tag remover
const stripHtml = (html) => html.replace(/<[^>]*>?/gm, '');

// A very basic scraper to find snippets in DuckDuckGo HTML results
const parseSnippets = (html) => {
    const results = [];
    // DuckDuckGo's results are often in divs with class "result__body"
    const snippetRegex = /<a class="result__a" href="([^"]+)">([^<]+)<\/a>.*?<a class="result__snippet" href="[^"]+">([^<]+)<\/a>/g;
    let match;
    while ((match = snippetRegex.exec(html)) !== null && results.length < 8) {
        results.push({
            title: stripHtml(match[2]),
            url: decodeURIComponent(match[1]),
            snippet: stripHtml(match[3]),
        });
    }
    return results;
};

const detectRoundsFromSnippets = (snippets) => {
    const detectedRounds = new Set();
    const textCorpus = snippets.map(s => `${s.title} ${s.snippet}`).join(' ');

    for (const [roundName, regex] of Object.entries(ROUND_REGEX)) {
        if (regex.test(textCorpus)) {
            detectedRounds.add(roundName);
        }
    }
    
    // Ensure "Coding" is present if "Technical" is, as it's very common
    if(detectedRounds.has("Technical") && !detectedRounds.has("Coding")){
        detectedRounds.add("Coding");
    }

    return detectedRounds.size > 0 ? Array.from(detectedRounds) : FALLBACK_ROUNDS;
};

export const discoverRounds = async (company, role) => {
    const query = encodeURIComponent(`${company} ${role} interview process rounds`);
    const url = `https://duckduckgo.com/html/?q=${query}`;

    try {
        const response = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
        });
        if (!response.ok) {
            console.error(`DuckDuckGo request failed with status: ${response.status}`);
            return { rounds: FALLBACK_ROUNDS, sources: [] };
        }

        const html = await response.text();
        const sources = parseSnippets(html);
        const rounds = detectRoundsFromSnippets(sources);

        return { rounds, sources };
    } catch (error) {
        console.error("Failed to discover interview rounds:", error);
        return { rounds: FALLBACK_ROUNDS, sources: [] };
    }
};
