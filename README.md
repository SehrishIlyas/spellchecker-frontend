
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

---

# 🔌 **Spellchecker Backend (Required)**

This frontend requires the SpellChecker API backend:

👉 **Repository:**
[https://github.com/SKMCHRC/SpellChecker/tree/main](https://github.com/SKMCHRC/SpellChecker/tree/main)

### **How to Run the Backend Locally**

Follow the backend repo instructions, but typically:

1. Clone the backend Repo and make sure API is available:

   ```sh
   git clone https://github.com/SehrishIlyas/contextual-grammar-spellcheck.git
   ```

### **Frontend API configuration**

Inside the UI, the default API URL field should be set to:

```
http://localhost:8000/api/v1/spellchecker/check
```

You can change this live in the editor’s **API URL input box**.

---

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