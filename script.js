document.addEventListener('DOMContentLoaded', () => {

  // -----------------------------------------------------
  // Backend URL — CHANGE THIS to your deployed Render URL
  // e.g. "https://your-backend-name.onrender.com"
  // -----------------------------------------------------
  const BACKEND_URL = "https://your-backend-name.onrender.com";

  // -----------------------------------------------------
  // Tab / sidebar section switching
  // -----------------------------------------------------
  const treeItems = document.querySelectorAll('.tree-item');
  const tabs = document.querySelectorAll('.tab');
  const panels = document.querySelectorAll('.panel');
  const ghostLinks = document.querySelectorAll('.btn-ghost[data-target]');

  function activateSection(target) {
    panels.forEach(panel => panel.classList.toggle('active', panel.id === target));
    treeItems.forEach(item => item.classList.toggle('active', item.dataset.target === target));
    tabs.forEach(tab => tab.classList.toggle('active', tab.dataset.target === target));
    // Re-trigger reveal animations for the newly shown panel
    const activePanel = document.getElementById(target);
    if (activePanel) {
      activePanel.querySelectorAll('.reveal').forEach(el => observer.observe(el));
    }
  }

  treeItems.forEach(item => item.addEventListener('click', () => activateSection(item.dataset.target)));
  tabs.forEach(tab => tab.addEventListener('click', () => activateSection(tab.dataset.target)));
  ghostLinks.forEach(link => link.addEventListener('click', () => activateSection(link.dataset.target)));

  // -----------------------------------------------------
  // Scroll-reveal animations (IntersectionObserver)
  // -----------------------------------------------------
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
      }
    });
  }, { threshold: 0.15 });

  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

  // -----------------------------------------------------
  // Typing effect for the hero role text
  // -----------------------------------------------------
  const roles = ["Full-Stack Developer", "Problem Solver", "GitHub Enthusiast", "Lifelong Learner"];
  const typingEl = document.getElementById('typing-text');
  let roleIndex = 0, charIndex = 0, deleting = false;

  function typeLoop() {
    if (!typingEl) return;
    const current = roles[roleIndex];

    if (!deleting) {
      typingEl.textContent = current.slice(0, charIndex + 1);
      charIndex++;
      if (charIndex === current.length) {
        deleting = true;
        setTimeout(typeLoop, 1400);
        return;
      }
    } else {
      typingEl.textContent = current.slice(0, charIndex - 1);
      charIndex--;
      if (charIndex === 0) {
        deleting = false;
        roleIndex = (roleIndex + 1) % roles.length;
      }
    }
    setTimeout(typeLoop, deleting ? 35 : 65);
  }
  typeLoop();

  // -----------------------------------------------------
  // Contact form -> Flask backend
  // -----------------------------------------------------
  const form = document.getElementById('contact-form');
  const statusEl = document.getElementById('form-status');
  const submitBtn = document.getElementById('contact-submit');

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        name: document.getElementById('name').value.trim(),
        email: document.getElementById('email').value.trim(),
        message: document.getElementById('message').value.trim(),
      };

      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';
      statusEl.textContent = '';
      statusEl.className = 'form-status';

      try {
        const res = await fetch(`${BACKEND_URL}/api/contact`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();

        if (res.ok) {
          statusEl.textContent = data.message || 'Message sent!';
          statusEl.classList.add('success');
          form.reset();
        } else {
          statusEl.textContent = data.error || 'Something went wrong. Please try again.';
          statusEl.classList.add('error');
        }
      } catch (err) {
        statusEl.textContent = 'Could not reach the server. Please try again later.';
        statusEl.classList.add('error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send message';
      }
    });
  }

  // -----------------------------------------------------
  // AI Chat Assistant
  // -----------------------------------------------------
  const chatToggle = document.getElementById('chat-toggle');
  const chatWindow = document.getElementById('chat-window');
  const chatClose = document.getElementById('chat-close');
  const chatBody = document.getElementById('chat-body');
  const chatInputForm = document.getElementById('chat-input-form');
  const chatInput = document.getElementById('chat-input');
  const chatSuggestions = document.getElementById('chat-suggestions');

  function openChat() {
    chatWindow.classList.add('open');
    chatInput.focus();
  }
  function closeChat() {
    chatWindow.classList.remove('open');
  }

  chatToggle.addEventListener('click', () => {
    chatWindow.classList.contains('open') ? closeChat() : openChat();
  });
  chatClose.addEventListener('click', closeChat);

  function addMessage(text, sender) {
    const msg = document.createElement('div');
    msg.className = `chat-msg ${sender}`;
    msg.textContent = text;
    chatBody.appendChild(msg);
    chatBody.scrollTop = chatBody.scrollHeight;
  }

  function showTyping() {
    const typing = document.createElement('div');
    typing.className = 'chat-typing';
    typing.id = 'chat-typing-indicator';
    typing.innerHTML = '<span></span><span></span><span></span>';
    chatBody.appendChild(typing);
    chatBody.scrollTop = chatBody.scrollHeight;
  }
  function hideTyping() {
    const typing = document.getElementById('chat-typing-indicator');
    if (typing) typing.remove();
  }

  async function sendToAssistant(text) {
    addMessage(text, 'user');
    showTyping();

    try {
      const res = await fetch(`${BACKEND_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json();
      hideTyping();
      addMessage(data.reply || "Sorry, I couldn't process that.", 'bot');
    } catch (err) {
      hideTyping();
      addMessage("I'm having trouble connecting right now — try the contact form instead!", 'bot');
    }
  }

  chatInputForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;
    chatInput.value = '';
    sendToAssistant(text);
  });

  chatSuggestions.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => sendToAssistant(chip.textContent));
  });

});
