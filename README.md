# Research Assistant

A college software project that helps users summarize text, discover related study topics, and save research notes using a Spring Boot REST API, a Manifest V3 Chrome extension, and the Google Gemini API.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Technologies Used](#2-technologies-used)
3. [Project Features](#3-project-features)
4. [Architecture and Workflow](#4-architecture-and-workflow)
5. [Project Structure](#5-project-structure)
6. [Backend and Frontend Details](#6-backend-and-frontend-details)
7. [Installation and Environment Configuration](#7-installation-and-environment-configuration)
8. [How to Run the Project](#8-how-to-run-the-project)
9. [API Reference](#9-api-reference)
10. [Changes Made in This Project](#10-changes-made-in-this-project)
11. [Notes and Limitations](#11-notes-and-limitations)

---

## 1. Project Overview

Research Assistant lets a user highlight text on any webpage (using the Chrome side panel extension) or paste text directly into the standalone web UI (`http://localhost:5175`), then send that text to a local Spring Boot backend (`http://localhost:7689`) to generate a short summary or a list of related reading topics via the Google Gemini REST API. Users can also write and save personal notes locally in the browser.

There is no backend database; text processing is handled per request through the Gemini API, and saved notes are stored in browser storage (`chrome.storage.local` or `localStorage`).

---

## 2. Technologies Used

| Layer | Technologies / Libraries |
|---|---|
| **Backend** | Java (`java.version` 17 in `pom.xml`, tested on JDK 25), Spring Boot `3.4.2`, Spring Web, Spring WebFlux (`WebClient`), Lombok (`1.18.42`), Jackson (`ObjectMapper`), Maven Wrapper (`mvnw` / `mvnw.cmd`) |
| **Frontend / Extension** | HTML5, CSS3, Vanilla JavaScript (ES6+), Chrome Extension Manifest V3 (`sidePanel`, `scripting`, `activeTab`, `storage`) |
| **Local Frontend Server** | Node.js built-in `http`, `fs`, and `path` modules (`serve-frontend.cjs`) |
| **External API** | Google Gemini REST API (`generateContent`, configured for `gemini-3.5-flash-lite` in `.env.example`) |
| **Startup Scripts** | PowerShell (`start-research-assistant.ps1`), Windows Batch (`start-research-assistant.bat`) |

---

## 3. Project Features

- **Text Summarization (`summarize`):** Generates a concise summary from either highlighted webpage text (extension mode) or text pasted into the input box.
- **Topic Suggestions (`suggest`):** Generates related topics and further reading suggestions formatted with headings and bullet points.
- **Dual-Mode Frontend:** Works both as a Chrome side panel extension and as a standalone browser page served on `http://localhost:5175`.
- **Local Research Notes:** Saves and reloads user notes using `chrome.storage.local` in extension mode or `localStorage` in standalone browser mode.
- **Input Validation & Error Display:** Rejects empty `operation`, empty `content`, or unknown operations with `400 Bad Request`, and renders API output and errors safely using `textContent`.

---

## 4. Architecture and Workflow

```mermaid
flowchart LR
    A["Chrome Side Panel / Web UI (sidepanel.js)"] -->|"POST /api/research/process (port 7689)"| B["ResearchController"]
    B --> C["ResearchService"]
    C -->|"POST generateContent (WebClient)"| D["Google Gemini API"]
    D -->|"JSON (candidates[0].content.parts[0].text)"| C
    C -->|"Plain text response"| B
    B -->|"200 OK / 400 Bad Request"| A
    A <-->|"Save / Load Notes"| E["Browser Storage (chrome.storage.local / localStorage)"]
```

### Request Flow

1. When the user clicks the extension icon, `background.js` opens `sidepanel.html` in Chrome's side panel. Alternatively, the user can open `http://localhost:5175` served by `serve-frontend.cjs`.
2. On page load, `sidepanel.js` loads saved notes from `chrome.storage.local` (extension context) or `localStorage` (browser tab context).
3. When the user clicks **Summarize** or **Suggest Topics**, `getInputText()` checks the `#sourceText` textarea first; if empty and running in Chrome extension mode, it executes `window.getSelection().toString()` on the active tab via `chrome.scripting.executeScript`.
4. `sidepanel.js` sends a `POST` request to `http://localhost:7689/api/research/process` with `{ "content": "...", "operation": "summarize" | "suggest" }`.
5. `ResearchController` delegates to `ResearchService.processContent(request)`.
6. `ResearchService` verifies `GEMINI_KEY`, validates the request, builds the prompt in `buildPrompt()`, posts the JSON payload to `geminiApiUrl + geminiApiKey` via `WebClient`, parses the response into `GeminiResponse` DTOs using Jackson, and returns the extracted text.
7. `sidepanel.js` displays the returned text inside `#results` using `textContent` and `white-space: pre-wrap`.

---

## 5. Project Structure

```text
research-assistant/
├── BackEnd/
│   └── spring-boot-api/
│       ├── .mvn/wrapper/
│       ├── src/
│       │   ├── main/
│       │   │   ├── java/com/research/assistant/
│       │   │   │   ├── controller/ResearchController.java
│       │   │   │   ├── dto/
│       │   │   │   │   ├── GeminiResponse.java
│       │   │   │   │   └── ResearchRequest.java
│       │   │   │   ├── service/ResearchService.java
│       │   │   │   └── ResearchAssistantApplication.java
│       │   │   └── resources/application.properties
│       │   └── test/
│       │       └── java/com/research/assistant/ResearchAssistantApplicationTests.java
│       ├── .env.example
│       ├── .gitattributes
│       ├── .gitignore
│       ├── mvnw
│       ├── mvnw.cmd
│       └── pom.xml
├── FrontEnd/
│   └── chrome-extension/
│       ├── background.js
│       ├── manifest.json
│       ├── sidepanel.css
│       ├── sidepanel.html
│       └── sidepanel.js
├── serve-frontend.cjs
├── start-research-assistant.bat
└── start-research-assistant.ps1
```

---

## 6. Backend and Frontend Details

### Backend (`BackEnd/spring-boot-api`)

- **`ResearchAssistantApplication.java`:** Standard Spring Boot entry point.
- **`ResearchController.java`:** REST controller mapped to `/api/research` with `@CrossOrigin(origins = "*")`, exposing `POST /process` and an `@ExceptionHandler(IllegalArgumentException.class)` returning HTTP `400`.
- **`ResearchService.java`:** Injects `gemini.api.url` and `gemini.api.key`, validates non-empty key/operation/content, formats prompts for `"summarize"` and `"suggest"`, calls the Gemini API synchronously (`.block()`), and parses `GeminiResponse`.
- **`ResearchRequest.java` & `GeminiResponse.java`:** Lombok `@Data` DTOs for incoming requests (`content`, `operation`) and nested Gemini response objects (`candidates -> content -> parts -> text`).

### Frontend (`FrontEnd/chrome-extension` & `serve-frontend.cjs`)

- **`manifest.json`:** Manifest V3 configuration granting `activeTab`, `storage`, `sidePanel`, `scripting`, and host permission for `http://localhost:7689/*` and `<all_urls>`, with CSP `script-src 'self'; object-src 'self'`.
- **`background.js`:** Enables opening the side panel when the toolbar action icon is clicked.
- **`sidepanel.html` / `sidepanel.css` / `sidepanel.js`:** Provides the `#sourceText` textarea, **Summarize** and **Suggest Topics** buttons (disabled during active requests), `#notes` textarea with **Save Notes**, and `#results` display container.
- **`serve-frontend.cjs`:** Lightweight Node.js HTTP server listening on `127.0.0.1:5175` that maps `/` to `sidepanel.html` and enforces path checks against directory traversal.

---

## 7. Installation and Environment Configuration

### Prerequisites

- **Java 17+** (project compiles with Java 17 target; verified with JDK 25)
- **Node.js** (required if running the standalone frontend server or launcher script)
- **Google Gemini API Key**
- **Google Chrome**

### Environment Setup

1. Navigate to `BackEnd/spring-boot-api/`.
2. Create a `.env` file based on `.env.example`:

```properties
GEMINI_URL=https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=
GEMINI_KEY=your_gemini_api_key_here
```

`application.properties` loads `.env` using `spring.config.import=optional:file:.env[.properties],optional:file:BackEnd/spring-boot-api/.env[.properties]`. `.env` is ignored in `.gitignore` so API keys are not committed to Git.

---

## 8. How to Run the Project

### Option 1: Windows Launcher Script

From the `research-assistant` root folder in PowerShell:

```powershell
.\start-research-assistant.bat
```

This runs `start-research-assistant.ps1`, which:
1. Starts the Spring Boot backend on port `7689` (if not already listening).
2. Starts `serve-frontend.cjs` on port `5175` (if not already listening).
3. Waits for both ports and opens `http://localhost:5175` in Google Chrome.

### Option 2: Run Manually

**Terminal 1 — Start the Backend (port `7689`):**
```powershell
cd BackEnd\spring-boot-api
.\mvnw.cmd spring-boot:run
```

**Terminal 2 — Start the Standalone Web UI (port `5175`):**
```powershell
node serve-frontend.cjs
```

Then open `http://localhost:5175` in Chrome.

### Option 3: Load as a Chrome Side Panel Extension

1. Start the backend (`.\mvnw.cmd spring-boot:run` inside `BackEnd/spring-boot-api`).
2. Open `chrome://extensions` in Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select `FrontEnd/chrome-extension`.
4. Open any webpage, highlight text, click the **Research Assistant** extension icon, and click **Summarize** or **Suggest Topics**.

### Running Backend Tests

```powershell
cd BackEnd\spring-boot-api
.\mvnw.cmd test
```

---

## 9. API Reference

### `POST /api/research/process`

- **URL:** `http://localhost:7689/api/research/process`
- **Headers:** `Content-Type: application/json`
- **Request Body:**
  ```json
  {
    "content": "Text to analyze...",
    "operation": "summarize"
  }
  ```
- **Supported `operation` values:** `"summarize"`, `"suggest"`
- **Responses:**
  - `200 OK` (`text/plain`): Generated summary or topic suggestions.
  - `400 Bad Request`: Returned when `operation` is missing/unknown or `content` is missing/blank.

---

## 10. Changes Made in This Project

The `research-assistant` Git repository (`selvamraja700/Research-Assistant`) contains a single `Initial Commit` (`a762738` by `selvam`). Comparing the current repository against the original starter code shows the following updates made on top of the base Spring Boot and Chrome extension template:

- **Directory and Package Restructuring:** Separated the project into `BackEnd/` and `FrontEnd/` folders, removed the unused `research-assistant.zip` archive, and moved the Java classes into `controller/`, `service/`, and `dto/` packages.
- **Environment and Build Configuration:** Added `.env` loading via `spring.config.import` in `application.properties`, added `.env.example` and `.gitignore` exclusion for `.env`, updated `lombok.version` to `1.18.42` in `pom.xml` for JDK 25 compatibility, and changed the backend port from `8080` to `7689` across backend, manifest, and frontend script.
- **Backend Validation and Error Handling:** Added checks for blank `GEMINI_KEY`, missing/blank `operation` and `content`, explicit `MediaType.APPLICATION_JSON` header in `ResearchService`, and an `@ExceptionHandler(IllegalArgumentException.class)` returning `400 Bad Request` in `ResearchController`.
- **Frontend Updates (`sidepanel.html`, `sidepanel.css`, `sidepanel.js`):**
  - Added the `#sourceText` textarea so text can be pasted directly in addition to reading page selections.
  - Added the **Suggest Topics** button (`operation: "suggest"`) in the UI.
  - Added fallback support for `localStorage` when opened outside Chrome's extension context, plus button disabling during active requests.
  - Replaced `innerHTML` result insertion with `textContent` and `white-space: pre-wrap` styling.
- **Local Startup Tooling:** Added `serve-frontend.cjs` (port `5175`) and Windows launch scripts (`start-research-assistant.ps1`, `start-research-assistant.bat`).

---

## 11. Notes and Limitations

- **API Dependency:** Requires a valid `GEMINI_KEY` and internet connectivity; `ResearchService` calls `WebClient` synchronously via `.block()`.
- **No Persistence Layer:** Notes are stored only in local browser storage (`chrome.storage.local` or `localStorage`), and AI responses are not saved on the server.
- **Restricted Browser Pages:** Chrome blocks content script injection (`chrome.scripting.executeScript`) on internal pages such as `chrome://` URLs; pasting text into `#sourceText` still works in those cases.
