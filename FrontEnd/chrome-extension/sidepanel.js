const API_URL = 'http://localhost:7689/api/research/process';
const hasExtensionApis = typeof chrome !== 'undefined' && Boolean(chrome.scripting && chrome.tabs && chrome.storage?.local);

document.addEventListener('DOMContentLoaded', () => {
    loadSavedNotes();
    document.getElementById('summarizeBtn').addEventListener('click', () => processContent('summarize'));
    document.getElementById('suggestBtn').addEventListener('click', () => processContent('suggest'));
    document.getElementById('saveNotesBtn').addEventListener('click', saveNotes);
});

function loadSavedNotes() {
    if (hasExtensionApis) {
        chrome.storage.local.get(['researchNotes'], (result) => {
            if (result.researchNotes) {
                document.getElementById('notes').value = result.researchNotes;
            }
        });
    } else {
        const saved = localStorage.getItem('researchNotes');
        if (saved) {
            document.getElementById('notes').value = saved;
        }
    }
}

async function getInputText() {
    const manualText = document.getElementById('sourceText').value.trim();
    if (manualText) {
        return manualText;
    }

    if (hasExtensionApis) {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab || !tab.id) {
            return '';
        }
        const scriptResults = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            function: () => window.getSelection().toString()
        });
        return scriptResults?.[0]?.result?.trim() || '';
    }

    return '';
}

async function processContent(operation) {
    const summarizeBtn = document.getElementById('summarizeBtn');
    const suggestBtn = document.getElementById('suggestBtn');
    summarizeBtn.disabled = true;
    suggestBtn.disabled = true;

    try {
        const content = await getInputText();
        if (!content) {
            showResult(hasExtensionApis ? 'Please select text on the page or paste text above first' : 'Please paste or type some text above first');
            return;
        }

        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content, operation })
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(errorText || `API Error: ${response.status}`);
        }

        const text = await response.text();
        showResult(text);
    } catch (error) {
        showResult('Error: ' + error.message);
    } finally {
        summarizeBtn.disabled = false;
        suggestBtn.disabled = false;
    }
}

async function saveNotes() {
    const notes = document.getElementById('notes').value;
    if (hasExtensionApis) {
        chrome.storage.local.set({ researchNotes: notes }, () => {
            alert('Notes saved successfully');
        });
    } else {
        localStorage.setItem('researchNotes', notes);
        alert('Notes saved successfully');
    }
}

function showResult(content) {
    const resultsEl = document.getElementById('results');
    const item = document.createElement('div');
    item.className = 'result-item';
    const textEl = document.createElement('div');
    textEl.className = 'result-content';
    textEl.textContent = content;
    item.appendChild(textEl);
    resultsEl.replaceChildren(item);
}
