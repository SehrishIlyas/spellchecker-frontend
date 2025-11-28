
---

# **Context-Aware Spellchecker — Frontend**

A lightweight **React + TypeScript** frontend for a context-aware spellchecker.
This app provides a real-time spellchecking experience backed by a server-side API. Features include:

* Live spellchecking with diff-aware efficiency
* Inline error highlighting
* Suggestion popovers
* Smart index shifting while typing

---

## 🚀 Features

* **Debounced API calls** (default: 2 seconds after typing stops)
* **Minimal diff detection** to avoid unnecessary API calls
* **Unicode-safe Base64 encoding**
* **Click-to-apply corrections**
* **Configurable API endpoint**
* **Uses shadcn/ui + Tailwind for a clean UI**

---

## 🧰 Tech Stack

* Vite
* React + TypeScript
* Tailwind CSS
* shadcn/ui
* lucide-react

# 🔌 **Spellchecker Backend (Required)**

This frontend works together with the **SpellChecker API backend**.
You must run the backend locally before the UI can perform spellchecking.

### 📦 **Backend Repository**

➡️ **[https://github.com/SehrishIlyas/contextual-grammar-spellcheck.git](https://github.com/SehrishIlyas/contextual-grammar-spellcheck.git)**

---

## 🚀 Running the Backend Locally

1. Clone the backend repository:

```sh
git clone https://github.com/SehrishIlyas/contextual-grammar-spellcheck.git
```

2. Follow the instructions in the backend repo to install dependencies and start the server.

Once running, the backend will expose the spellchecking API on `localhost`.

---

## 🔧 Frontend API Configuration

The frontend communicates with the backend through API URL.
You can update the API URL in the editor’s API URL input box to point to a different IP or port if your backend is running elsewhere—no rebuild required.

# ⚡ Quick Start (Frontend)

### 1. Install dependencies

```sh
npm install
```

### 2. Run development server

```sh
npm run dev
```

### 3. Build for production

```sh
npm run build
```

---

# 📁 Project Layout

```
src/
  components/
    SpellcheckEditor.tsx   # Main editor + spellcheck integration
  main.tsx                 # App bootstrap
vite.config.ts             # Vite config + dev server port
index.html                 # Root HTML file
```

---

# 🔍 How the Spellcheck Flow Works

### **1. Debounced network requests**

* API is called **1 seconds** after the user stops typing
* Prevents overwhelming the backend
* If the text hasn’t truly changed, the call is skipped

---

### **2. Minimal diff detection**

Before sending a request, the client compares:

* `oldText`
* `newText`

Then determines:

* the changed region
* whether existing errors should be shifted or removed

---

### **3. Request format**

**POST /api/v1/spellchecker/check**

Payload:

```json
{
  "oldText": "<base64>",
  "newText": "<base64>",
  "abriviationsAllowed": false
}
```

Text is encoded using:

```ts
btoa(unescape(encodeURIComponent(text)));
```

---

### **4. Response format**

The backend responds with:

```ts
interface SpellcheckResponse {
  status: string;
  errorText: string;
  response_start_index: number;
  response_end_index: number;
  response: WordEntry[];
}
```

Each error entry:

```ts
interface WordEntry {
  word: string;
  index: number;
  length: number;
  isCorrect: boolean;
  suggestions: string[];
}
```

---

### **5. Error handling logic (frontend)**

The frontend:

* Drops errors overlapping with the changed section
* Shifts subsequent errors by `(newLen - oldLen)`
* Adds new server-reported errors
* Keeps editor rendering consistent
* Updates indexes instantly when applying suggestions

---

# 📝 Notes

* Browser's built-in spellchecker is disabled (all checking is server-side)
* Fully supports large text blocks
* API endpoint is editable directly in the UI
* Works with any LanguageTool-based or compatible backend

---