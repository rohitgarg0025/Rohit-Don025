import os
import sqlite3
import smtplib
from email.mime.text import MIMEText
from datetime import datetime

from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)

# Allow requests from your GitHub Pages frontend.
# CHANGE THIS to your actual GitHub Pages URL once deployed,
# e.g. "https://your-username.github.io"
CORS(app, resources={r"/api/*": {"origins": "*"}})

DB_PATH = os.path.join(os.path.dirname(__file__), "messages.db")

# ---------------------------------------------------------
# Database setup
# ---------------------------------------------------------
def init_db():
    conn = sqlite3.connect(DB_PATH)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            message TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    """)
    conn.commit()
    conn.close()

init_db()


# ---------------------------------------------------------
# Email sending (optional — only runs if env vars are set)
# ---------------------------------------------------------
def send_email_notification(name, email, message):
    smtp_email = os.environ.get("SMTP_EMAIL")
    smtp_password = os.environ.get("SMTP_PASSWORD")
    to_email = os.environ.get("TO_EMAIL", smtp_email)

    if not smtp_email or not smtp_password:
        # Email not configured — skip silently, message is still saved in DB
        return False

    body = f"New portfolio contact message\n\nFrom: {name} <{email}>\n\n{message}"
    msg = MIMEText(body)
    msg["Subject"] = f"Portfolio contact: {name}"
    msg["From"] = smtp_email
    msg["To"] = to_email

    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465) as server:
            server.login(smtp_email, smtp_password)
            server.sendmail(smtp_email, [to_email], msg.as_string())
        return True
    except Exception as e:
        print("Email send failed:", e)
        return False


# ---------------------------------------------------------
# Routes
# ---------------------------------------------------------
@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"})


# ---------------------------------------------------------
# AI Chat Assistant (lightweight rule-based knowledge base)
# CHANGE THIS: edit the facts below to match your real info
# ---------------------------------------------------------
PROFILE = {
    "name": "Rohit Garg",
    "role": "Full-Stack Developer",
    "skills": "JavaScript, TypeScript, Python, React, Node.js, Express, MongoDB, Flask, Git, GitHub",
    "projects": "Rohit has built a few projects using React, Node.js, MongoDB, Python and Flask — check the Projects tab above for details, live demos, and source code links.",
    "contact": "You can reach Rohit through the contact form on this site, or connect via LinkedIn, Instagram, or YouTube — all linked in the sidebar and Contact tab.",
    "hire": "Rohit is open to opportunities and collaborations. The best way to reach out is the contact form on this site, or a direct message on LinkedIn.",
    "education": "Add your education/college details here so the assistant can answer questions about it.",
}

# Each intent has a list of trigger keywords and a response.
# Simple keyword scoring decides which intent best matches the user's message.
INTENTS = [
    {
        "keywords": ["skill", "know", "tech", "stack", "language", "framework"],
        "reply": f"Rohit works with: {PROFILE['skills']}. He's a {PROFILE['role']}.",
    },
    {
        "keywords": ["project", "built", "made", "work", "portfolio"],
        "reply": PROFILE["projects"],
    },
    {
        "keywords": ["contact", "reach", "email", "message", "connect", "linkedin", "instagram", "youtube", "social"],
        "reply": PROFILE["contact"],
    },
    {
        "keywords": ["hire", "job", "opportunity", "collab", "freelance", "work with"],
        "reply": PROFILE["hire"],
    },
    {
        "keywords": ["who", "about", "yourself", "you"],
        "reply": f"I'm a small assistant here to help you learn about {PROFILE['name']}, a {PROFILE['role']}. Ask me about his skills, projects, or how to contact him!",
    },
    {
        "keywords": ["college", "education", "study", "degree"],
        "reply": PROFILE["education"],
    },
    {
        "keywords": ["hello", "hi", "hey"],
        "reply": f"Hey there! 👋 I'm {PROFILE['name']}'s portfolio assistant. Ask me about his skills, projects, or how to get in touch.",
    },
    {
        "keywords": ["thank", "thanks"],
        "reply": "You're welcome! Let me know if there's anything else you'd like to know.",
    },
]

FALLBACK_REPLY = (
    "I'm not sure about that one — but I can tell you about Rohit's skills, "
    "his projects, or how to get in touch. What would you like to know?"
)


def get_chat_reply(user_message):
    text = user_message.lower()
    best_intent = None
    best_score = 0

    for intent in INTENTS:
        score = sum(1 for kw in intent["keywords"] if kw in text)
        if score > best_score:
            best_score = score
            best_intent = intent

    if best_intent and best_score > 0:
        return best_intent["reply"]
    return FALLBACK_REPLY


@app.route("/api/chat", methods=["POST"])
def chat():
    data = request.get_json(silent=True) or {}
    user_message = (data.get("message") or "").strip()

    if not user_message:
        return jsonify({"error": "Message cannot be empty."}), 400
    if len(user_message) > 500:
        return jsonify({"error": "Message is too long."}), 400

    reply = get_chat_reply(user_message)
    return jsonify({"reply": reply})


@app.route("/api/contact", methods=["POST"])
def contact():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip()
    message = (data.get("message") or "").strip()

    # Basic validation
    if not name or not email or not message:
        return jsonify({"error": "All fields (name, email, message) are required."}), 400
    if "@" not in email or "." not in email:
        return jsonify({"error": "Please provide a valid email address."}), 400
    if len(message) > 5000:
        return jsonify({"error": "Message is too long."}), 400

    # Save to database
    conn = sqlite3.connect(DB_PATH)
    conn.execute(
        "INSERT INTO messages (name, email, message, created_at) VALUES (?, ?, ?, ?)",
        (name, email, message, datetime.utcnow().isoformat())
    )
    conn.commit()
    conn.close()

    # Try to send an email notification (won't fail the request if unset)
    send_email_notification(name, email, message)

    return jsonify({"success": True, "message": "Thanks! Your message has been received."})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)
