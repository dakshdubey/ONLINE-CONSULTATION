// State Management
const state = {
    user: JSON.parse(localStorage.getItem('user')) || null,
    token: localStorage.getItem('token') || null,
    currentView: 'home',
    socket: null
};

// --- API Helpers ---
async function apiFetch(endpoint, options = {}) {
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers
    };
    if (state.token) {
        headers['Authorization'] = `Bearer ${state.token}`;
    }

    const response = await fetch(`/api${endpoint}`, { ...options, headers });
    if (response.status === 401 || response.status === 403) {
        handleLogout();
    }
    return response.json();
}

// --- Auth Views ---
function renderLogin() {
    return `
        <div class="card">
            <h2>Login to ConsultEase</h2>
            <form id="login-form">
                <div class="form-group">
                    <label>Email</label>
                    <input type="email" id="email" required placeholder="name@example.com">
                </div>
                <div class="form-group">
                    <label>Password</label>
                    <input type="password" id="password" required placeholder="••••••••">
                </div>
                <button type="submit" class="btn btn-primary">Login</button>
            </form>
            <p class="mt-20 text-muted">Don't have an account? <a href="#" id="go-register">Sign Up</a></p>
        </div>
    `;
}

function renderRegister() {
    return `
        <div class="card">
            <h2>Create Account</h2>
            <form id="register-form">
                <div class="form-group">
                    <label>Full Name</label>
                    <input type="text" id="name" required>
                </div>
                <div class="form-group">
                    <label>Email</label>
                    <input type="email" id="email" required>
                </div>
                <div class="form-group">
                    <label>Phone</label>
                    <input type="text" id="phone" required>
                </div>
                <div class="form-group">
                    <label>Role</label>
                    <select id="role">
                        <option value="user">User (Client)</option>
                        <option value="professional">Professional (Expert)</option>
                    </select>
                </div>
                <div id="prof-extra" class="hidden">
                    <div class="form-group">
                        <label>Category</label>
                        <select id="category">
                            <option value="doctor">Doctor</option>
                            <option value="lawyer">Lawyer</option>
                            <option value="mentor">Mentor</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Specialization</label>
                        <input type="text" id="specialization">
                    </div>
                    <div class="form-group">
                        <label>Experience (Years)</label>
                        <input type="number" id="experience">
                    </div>
                    <div class="form-group">
                        <label>Price Per Session (₹)</label>
                        <input type="number" id="price">
                    </div>
                </div>
                <div class="form-group">
                    <label>Password</label>
                    <input type="password" id="password" required>
                </div>
                <button type="submit" class="btn btn-primary">Register</button>
            </form>
            <p class="mt-20 text-muted">Already have an account? <a href="#" id="go-login">Login</a></p>
        </div>
    `;
}

// --- Dashboard Views ---
async function renderUserDashboard() {
    const professionals = await apiFetch('/user/browse');
    return `
        <h2>Find Experts</h2>
        <div class="search-filter mb-20">
            <input type="text" placeholder="Search by name or specialty...">
        </div>
        ${professionals.map(p => `
            <div class="card prof-card">
                <div class="prof-avatar">${p.name[0]}</div>
                <div style="flex:1">
                    <h3>${p.name}</h3>
                    <p class="text-muted">${p.category} | ${p.specialization}</p>
                    <p><strong>₹${p.price_per_session}</strong> per session</p>
                </div>
                <button class="btn btn-secondary" onclick="openBooking('${p.id}', '${p.name}')" style="width: auto">Book</button>
            </div>
        `).join('')}
    `;
}

async function renderProfessionalDashboard() {
    const data = await apiFetch('/professional/appointments');
    return `
        <h2>Your Appointments</h2>
        ${data.length === 0 ? '<p class="text-muted">No appointments yet.</p>' : data.map(a => `
            <div class="card">
                <div style="display:flex; justify-content:between; align-items:center">
                    <div>
                        <h3>${a.client_name}</h3>
                        <p class="text-muted">${new Date(a.appointment_date).toDateString()} at ${a.appointment_time}</p>
                    </div>
                    <span class="status-badge status-${a.status}">${a.status}</span>
                </div>
                <p class="mt-20">Mode: ${a.mode}</p>
                ${a.status === 'pending' ? `
                    <div class="mt-20" style="display:flex; gap:10px">
                        <button class="btn btn-primary" onclick="handleAppointment('${a.id}', 'confirmed')">Accept</button>
                        <button class="btn btn-secondary" onclick="handleAppointment('${a.id}', 'cancelled')">Reject</button>
                    </div>
                ` : `<button class="btn btn-primary mt-20" onclick="startSession('${a.id}')">Start Session</button>`}
            </div>
        `).join('')}
    `;
}

// --- Dashboard Views ---
async function renderAdminDashboard() {
    const stats = await apiFetch('/admin/stats');
    const pending = await apiFetch('/admin/pending-verifications');
    return `
        <h2>Admin Overview</h2>
        <div class="card" style="display:grid; grid-template-columns: 1fr 1fr; gap:10px">
            <div><p class="text-muted">Users</p><h3>${stats.users}</h3></div>
            <div><p class="text-muted">Experts</p><h3>${stats.professionals}</h3></div>
            <div><p class="text-muted">Bookings</p><h3>${stats.appointments}</h3></div>
            <div><p class="text-muted">Revenue</p><h3>₹${stats.earnings}</h3></div>
        </div>
        <h3 class="mt-20">Pending Verifications</h3>
        ${pending.length === 0 ? '<p class="text-muted">No pending verifications.</p>' : pending.map(p => `
            <div class="card prof-card">
                <div style="flex:1">
                    <h3>${p.name}</h3>
                    <p class="text-muted">${p.category} | ${p.specialization}</p>
                </div>
                <button class="btn btn-primary" onclick="verifyPro('${p.id}')" style="width: auto">Verify</button>
            </div>
        `).join('')}
    `;
}

function renderChat(roomId, name) {
    initSocket(roomId);
    return `
        <div class="chat-header" style="margin-bottom: 20px; display:flex; align-items:center; gap:10px">
            <button class="btn" onclick="navigate('home')" style="width: auto; padding: 5px 10px"><i class="fa-solid fa-house"></i></button>
            <span>Chatting with ${name}</span>
        </div>
        <div class="chat-container">
            <div id="chat-messages" class="chat-messages card" style="height: 400px; overflow-y: auto; margin-bottom: 10px; padding: 15px;"></div>
            <div class="chat-input card" style="display:flex; gap:10px">
                <input type="text" id="msg-input" placeholder="Type a message...">
                <button class="btn btn-primary" id="send-btn" style="width: auto"><i class="fa-solid fa-paper-plane"></i></button>
            </div>
        </div>
    `;
}

function initSocket(roomId) {
    if (state.socket) state.socket.disconnect();
    state.socket = io();

    state.socket.emit('join_room', roomId);

    state.socket.on('receive_message', (data) => {
        const msgDiv = document.getElementById('chat-messages');
        if (msgDiv) {
            const isMe = data.senderId === state.user.id;
            msgDiv.innerHTML += `
                <div class="message ${isMe ? 'message-sent' : 'message-received'}" style="margin-bottom: 10px; padding: 8px 12px; border-radius: 10px; max-width: 80%; ${isMe ? 'align-self: flex-end; background: var(--primary);' : 'align-self: flex-start; background: var(--glass);'}">
                    <p>${data.message}</p>
                </div>
            `;
            msgDiv.scrollTop = msgDiv.scrollHeight;
        }
    });

    setTimeout(() => {
        const sendBtn = document.getElementById('send-btn');
        if (sendBtn) {
            sendBtn.onclick = () => {
                const input = document.getElementById('msg-input');
                if (input.value.trim()) {
                    state.socket.emit('send_message', {
                        roomId,
                        message: input.value,
                        senderId: state.user.id,
                        senderName: state.user.name
                    });
                    input.value = '';
                }
            };
        }
    }, 200);
}

// --- Router ---
async function navigate(view, params = {}) {
    state.currentView = view;
    const content = document.getElementById('app-content');

    if (!state.token && view !== 'register') {
        content.innerHTML = renderLogin();
        attachAuthListeners();
        return;
    }

    switch (view) {
        case 'home':
            if (state.user.role === 'user') content.innerHTML = await renderUserDashboard();
            else if (state.user.role === 'professional') content.innerHTML = await renderProfessionalDashboard();
            else if (state.user.role === 'admin') content.innerHTML = await renderAdminDashboard();
            break;
        case 'chat':
            content.innerHTML = renderChat(params.roomId, params.name);
            break;
        case 'register':
            content.innerHTML = renderRegister();
            attachAuthListeners();
            break;
        case 'profile':
            content.innerHTML = `<h2>Profile</h2><p>Name: ${state.user.name}</p><p>Role: ${state.user.role}</p><button class="btn btn-secondary mt-20" onclick="handleLogout()">Logout</button>`;
            break;
    }

    updateNavSelection();
}

// --- Event Listeners ---
function attachAuthListeners() {
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.onsubmit = async (e) => {
            e.preventDefault();
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            const res = await apiFetch('/auth/login', {
                method: 'POST',
                body: JSON.stringify({ email, password })
            });
            if (res.token) {
                state.token = res.token;
                state.user = res.user;
                localStorage.setItem('token', res.token);
                localStorage.setItem('user', JSON.stringify(res.user));
                initApp();
            } else {
                alert(res.message);
            }
        };
    }

    const regForm = document.getElementById('register-form');
    if (regForm) {
        document.getElementById('role').onchange = (e) => {
            document.getElementById('prof-extra').classList.toggle('hidden', e.target.value !== 'professional');
        };

        regForm.onsubmit = async (e) => {
            e.preventDefault();
            const name = document.getElementById('name').value;
            const email = document.getElementById('email').value;
            const phone = document.getElementById('phone').value;
            const role = document.getElementById('role').value;
            const password = document.getElementById('password').value;

            let professionalDetails = null;
            if (role === 'professional') {
                professionalDetails = {
                    category: document.getElementById('category').value,
                    specialization: document.getElementById('specialization').value,
                    experience: document.getElementById('experience').value,
                    price_per_session: document.getElementById('price').value
                };
            }

            const res = await apiFetch('/auth/register', {
                method: 'POST',
                body: JSON.stringify({ name, email, phone, role, password, professionalDetails })
            });

            if (res.message.includes('successfully')) {
                alert('Registration successful! Please login.');
                navigate('login');
            } else {
                alert(res.message);
            }
        };
    }

    if (document.getElementById('go-register')) document.getElementById('go-register').onclick = () => navigate('register');
    if (document.getElementById('go-login')) document.getElementById('go-login').onclick = () => navigate('home');
}

function updateNavSelection() {
    const bottomNav = document.getElementById('bottom-nav');
    if (state.token) {
        bottomNav.classList.remove('hidden');
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.toggle('active', item.dataset.view === state.currentView);
        });
    } else {
        bottomNav.classList.add('hidden');
    }
}

function handleLogout() {
    localStorage.clear();
    state.token = null;
    state.user = null;
    navigate('home');
}

function initApp() {
    if (state.token) {
        document.getElementById('user-profile-btn').classList.remove('hidden');
        navigate('home');
    } else {
        navigate('login');
    }
}

// Global functions for inline onclicks
window.handleLogout = handleLogout;
window.openBooking = (id, name) => alert(`Booking flow for ${name} involves date selection and Razorpay.`);
window.verifyPro = async (id) => {
    await apiFetch('/admin/verify-pro', {
        method: 'POST',
        body: JSON.stringify({ userId: id })
    });
    navigate('home');
};
window.startSession = (id) => navigate('chat', { roomId: id, name: 'Client' });
window.handleAppointment = async (id, status) => {
    await apiFetch('/professional/appointments/handle', {
        method: 'POST',
        body: JSON.stringify({ appointmentId: id, status })
    });
    navigate('home');
};

// Initial Start
document.addEventListener('DOMContentLoaded', () => {
    initApp();

    document.querySelectorAll('.nav-item').forEach(item => {
        item.onclick = (e) => {
            e.preventDefault();
            navigate(item.dataset.view);
        };
    });
});
