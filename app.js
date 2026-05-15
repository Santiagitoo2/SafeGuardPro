/* ============================================
   SAFEGUARD AI - VERSIÓN SIN FIRESTORE
   Funciona con localStorage + EmailJS
   ============================================ */

// ===== CONFIGURACIÓN FIREBASE (Solo Auth) =====
const firebaseConfig = {
    apiKey: "AIzaSyBoiO0avHIuuPjiNxM2y1XXerTeMluEsCY",
    authDomain: "safeguard-pro-f2379.firebaseapp.com",
    projectId: "safeguard-pro-f2379",
    storageBucket: "safeguard-pro-f2379.firebasestorage.app",
    messagingSenderId: "544351729",
    appId: "1:544351729:web:25f0d946b239c005099050"
};

if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();

// ===== CONFIGURACIÓN EMAILJS =====
emailjs.init("AUqQXRs8AcnS96ygM");
const EMAILJS_SERVICE_ID = "service_kp7mufg";
const EMAILJS_TEMPLATE_ID = "template_8w6tle8";

// ===== VARIABLES GLOBALES =====
let currentUser = null;
let currentEmergencyType = "medical";
let contacts = [];
let lastLocation = null;
let mapInstance = null;
let routingControl = null;
let isSendingSos = false;
let lastEmergencyTime = 0;
let speechRecognition = null;
let isListening = false;
let whatsappEnabled = true;
let gmailEnabled = true;
let motionEnabled = true;
let userMarker = null;
let ringtoneAudio = null;
let isCallActive = false;
let callTimerInterval = null;
let callSeconds = 0;
let inactivityTimer = null;

// ===== RESPUESTAS DEL CHATBOT =====
const aiResponses = {
    medical: "🚑 **EMERGENCIA MÉDICA**\n\n📌 **PRIMEROS AUXILIOS:**\n1️⃣ Llama al 911 inmediatamente\n2️⃣ No muevas a la persona si hay lesión de cuello/columna\n3️⃣ Controla hemorragias con presión directa\n4️⃣ Verifica respiración y pulso\n5️⃣ Si no respira, inicia RCP (30 compresiones, 2 respiraciones)\n6️⃣ Mantén a la persona caliente y tranquila\n\n⚠️ **Activa el botón SOS ROJO** para alertar a tus contactos de emergencia.",
    fire: "🔥 **INCENDIO**\n\n📌 **PROTOCOLO DE EVACUACIÓN:**\n1️⃣ Aléjate del fuego inmediatamente\n2️⃣ Cubre nariz y boca con un paño húmedo\n3️⃣ Gatea si hay humo (el aire limpio está cerca del suelo)\n4️⃣ Cierra todas las puertas tras de ti\n5️⃣ Reúnete en el punto de encuentro\n6️⃣ **NO uses ascensores**\n7️⃣ Llama a bomberos (911)\n\n⚠️ **Activa el SOS para alertar a tus contactos**",
    security: "🚨 **PELIGRO/SEGURIDAD**\n\n📌 **PROTOCOLO DE SEGURIDAD:**\n1️⃣ Busca un lugar seguro inmediatamente\n2️⃣ **NO enfrentes al agresor**\n3️⃣ Activa el **MODO DISCRETO** (botón ojo) - parece calculadora\n4️⃣ Grita 'FUEGO' para llamar la atención\n5️⃣ Memoriza características del agresor\n6️⃣ Llama al 911 cuando estés seguro\n7️⃣ Usa la **llamada simulada** para disuadir\n\n⚠️ **Activa el SOS para ayuda inmediata**",
    accident: "💥 **ACCIDENTE DE TRÁNSITO**\n\n📌 **PROTOCOLO:**\n1️⃣ Verifica si hay heridos\n2️⃣ Enciende luces intermitentes\n3️⃣ Coloca triángulos de seguridad\n4️⃣ **NO muevas a heridos graves**\n5️⃣ Llama al 911\n6️⃣ Toma fotos del lugar\n7️⃣ Intercambia información con el otro conductor\n\n⚠️ **Comparte tu ubicación usando el mapa**",
    natural: "🌊 **DESASTRE NATURAL**\n\n📌 **PROTOCOLO:**\n1️⃣ Mantén la calma\n2️⃣ Busca un lugar elevado (inundaciones)\n3️⃣ Aléjate de ventanas (terremotos)\n4️⃣ Escucha información oficial\n5️⃣ Prepara mochila de emergencia\n6️⃣ Sigue instrucciones de protección civil\n\n⚠️ **Activa el SOS para alertar a tus contactos**",
    default: "🤖 **SafeGuard AI - Asistente de Seguridad**\n\nPuedo ayudarte con:\n\n📌 **Comandos disponibles:**\n• 'Emergencia médica' - Primeros auxilios\n• 'Incendio' - Protocolo de evacuación\n• 'Peligro' - Consejos de seguridad\n• 'Accidente' - Protocolo vehicular\n• 'Mapa' - Instrucciones del mapa\n• 'Modo discreto' - Calculadora falsa\n• 'Llamada' - Simulación o real\n\n🔴 **¿Emergencia real?** Presiona el botón SOS ROJO\n\n⚠️ **Si es grave, llama al 911 ahora mismo**"
};

// ===== INICIALIZACIÓN =====
document.addEventListener('DOMContentLoaded', () => {
    console.log("🚀 SafeGuard AI - Iniciando...");
    initAuth();
    setupNavigation();
    initMotionDetection();
    initVoiceCommands();
    startLocationTracking();
    initCallSimulator();
    updateStats();
    resetInactivityTimer();
    
    ['mousemove', 'keypress', 'click', 'touchstart'].forEach(event => {
        document.addEventListener(event, resetInactivityTimer);
    });
});

// ===== TIMER DE INACTIVIDAD =====
function resetInactivityTimer() {
    if (inactivityTimer) clearTimeout(inactivityTimer);
    if (currentUser) {
        inactivityTimer = setTimeout(() => {
            if (currentUser) {
                showNotification("🔒 Sesión cerrada por inactividad", "warning");
                logout();
            }
        }, 30 * 60 * 1000);
    }
}

// ===== ACTUALIZAR ESTADÍSTICAS =====
function updateStats() {
    const contactCountSpan = document.getElementById('contactCount');
    if (contactCountSpan) contactCountSpan.textContent = contacts.length;
}

// ===== AUTENTICACIÓN (Solo Auth, sin Firestore) =====
function initAuth() {
    auth.onAuthStateChanged(async (user) => {
        if (user) {
            currentUser = user;
            await loadUserDataLocal();  // Usar solo localStorage
            showMainApp();
            updateUserUI();
            initApp();
            resetInactivityTimer();
            showNotification(`✅ ¡Bienvenido ${user.displayName || 'usuario'}!`, "success");
        } else {
            showLoginScreen();
        }
    });
    document.getElementById('googleLoginBtn')?.addEventListener('click', () => loginWithGoogle());
    document.getElementById('logoutBtn')?.addEventListener('click', () => logout());
}

async function loginWithGoogle() {
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
        showNotification("🔐 Conectando con Google...", "info");
        const result = await auth.signInWithPopup(provider);
        showNotification(`✅ ¡Bienvenido ${result.user.displayName || 'usuario'}!`, "success");
    } catch (error) {
        console.error(error);
        showNotification("Error al iniciar sesión: " + error.message, "error");
    }
}

// Cargar datos SOLO de localStorage
async function loadUserDataLocal() {
    if (!currentUser) return;
    
    const storageKey = `safeguard_${currentUser.uid}`;
    const savedData = localStorage.getItem(storageKey);
    
    if (savedData) {
        const data = JSON.parse(savedData);
        contacts = data.contacts || [];
        whatsappEnabled = data.whatsappEnabled !== false;
        gmailEnabled = data.gmailEnabled !== false;
        motionEnabled = data.motionEnabled !== false;
    } else {
        contacts = [];
        whatsappEnabled = true;
        gmailEnabled = true;
        motionEnabled = true;
    }
    
    renderContacts();
    updateTogglesUI();
    updateStats();
}

// Guardar datos SOLO en localStorage
function saveUserDataLocal() {
    if (!currentUser) return;
    
    const storageKey = `safeguard_${currentUser.uid}`;
    const dataToSave = {
        contacts: contacts,
        whatsappEnabled: whatsappEnabled,
        gmailEnabled: gmailEnabled,
        motionEnabled: motionEnabled,
        lastUpdated: new Date().toISOString()
    };
    
    localStorage.setItem(storageKey, JSON.stringify(dataToSave));
    updateStats();
    showNotification("✅ Datos guardados localmente", "success");
}

function updateTogglesUI() {
    const wt = document.getElementById('whatsappToggle');
    const gt = document.getElementById('gmailToggle');
    const mt = document.getElementById('motionToggle');
    if (wt) wt.classList.toggle('active', whatsappEnabled);
    if (gt) gt.classList.toggle('active', gmailEnabled);
    if (mt) mt.classList.toggle('active', motionEnabled);
}

function updateUserUI() {
    const nameSpan = document.getElementById('userName');
    const avatar = document.getElementById('userAvatar');
    if (nameSpan) nameSpan.textContent = currentUser?.displayName?.split(' ')[0] || 'Usuario';
    if (avatar && currentUser?.photoURL) avatar.src = currentUser.photoURL;
}

function showMainApp() {
    document.getElementById('loginScreen')?.classList.remove('active');
    document.getElementById('mainAppScreen')?.classList.add('active');
}

function showLoginScreen() {
    document.getElementById('loginScreen')?.classList.add('active');
    document.getElementById('mainAppScreen')?.classList.remove('active');
    document.getElementById('chatbotScreen')?.classList.remove('active');
    document.getElementById('mapScreen')?.classList.remove('active');
    document.getElementById('callSimulatorScreen')?.classList.remove('active');
}

async function logout() {
    if (inactivityTimer) clearTimeout(inactivityTimer);
    await auth.signOut();
    currentUser = null;
    contacts = [];
    showNotification("👋 Sesión cerrada", "info");
}

function initApp() {
    renderContacts();
    setupEmergencySelector();
    setupPanicButton();
    setupToggles();
    setupContactButton();
    setupCloseAlertButton();
    initChatbot();
    setupClearChat();
    initAdvancedMap();
    if (Notification.permission === 'default') Notification.requestPermission();
    showNotification("✅ SafeGuard AI - Listo", "success");
}

// ===== SELECTOR EMERGENCIA =====
function setupEmergencySelector() {
    document.querySelectorAll('.emergency-type').forEach(btn => {
        if (!btn.dataset.type) return;
        btn.addEventListener('click', () => {
            currentEmergencyType = btn.dataset.type;
            document.querySelectorAll('.emergency-type').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const types = {
                medical: "🚑 Médica", fire: "🔥 Incendio",
                security: "🚨 Peligro", accident: "💥 Accidente",
                natural: "🌊 Desastre Natural"
            };
            showNotification(`Tipo: ${types[currentEmergencyType]}`, "info");
        });
    });
}

// ===== OBTENER INFORMACIÓN DEL DISPOSITIVO =====
async function getDeviceInfo() {
    const info = {
        battery: 'Desconocido',
        network: 'Desconocido',
        platform: navigator.platform,
        device: /Mobile|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'Móvil' : 'Escritorio'
    };
    
    try {
        if (navigator.getBattery) {
            const battery = await navigator.getBattery();
            info.battery = `${Math.round(battery.level * 100)}%`;
            if (!battery.charging) info.battery += ' (Descargando)';
        }
    } catch(e) {}
    
    try {
        if (navigator.connection) {
            info.network = `${navigator.connection.effectiveType || 'desconocido'}`;
            if (navigator.connection.downlink) info.network += ` (${navigator.connection.downlink} Mbps)`;
        }
    } catch(e) {}
    
    return info;
}

// ===== BOTÓN SOS CON MENSAJE ROBUSTO =====
function setupPanicButton() {
    document.getElementById('panicButton')?.addEventListener('click', () => {
        activateEmergency('manual');
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    });
}

async function activateEmergency(origin = 'manual') {
    if (isSendingSos) {
        showNotification("⚠️ Ya hay una alerta en proceso", "warning");
        return;
    }
    
    const now = Date.now();
    if (now - lastEmergencyTime < 10000) {
        showNotification("⏱️ Espera 10 segundos entre alertas", "warning");
        return;
    }
    lastEmergencyTime = now;
    isSendingSos = true;

    showNotification("🚨 Enviando alerta de emergencia...", "warning");

    const location = await getCurrentLocation();
    const mapsLink = location ? `https://maps.google.com/?q=${location.lat},${location.lng}` : "Ubicación no disponible";
    const timestamp = new Date().toLocaleString('es-ES', { timeZone: 'America/Lima' });
    const deviceInfo = await getDeviceInfo();

    const types = {
        medical: { emoji: "🚑", text: "EMERGENCIA MÉDICA", instructions: "NECESITO ASISTENCIA MÉDICA URGENTE" },
        fire: { emoji: "🔥", text: "INCENDIO", instructions: "HAY UN INCENDIO, NECESITO BOMBEROS" },
        security: { emoji: "🚨", text: "PELIGRO", instructions: "ESTOY EN PELIGRO, NECESITO AYUDA POLICIAL" },
        accident: { emoji: "💥", text: "ACCIDENTE", instructions: "HE TENIDO UN ACCIDENTE GRAVE" },
        natural: { emoji: "🌊", text: "DESASTRE NATURAL", instructions: "ZONA DE DESASTRE, EVACUACIÓN NECESARIA" }
    };
    const info = types[currentEmergencyType] || types.medical;
    
    // MENSAJE ROBUSTO
    const message = `🔴🔴🔴 ¡ALERTA DE EMERGENCIA! 🔴🔴🔴

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${info.emoji} ${info.text}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📌 ${info.instructions}

📍 UBICACIÓN EXACTA:
${mapsLink}

🕐 FECHA Y HORA:
${timestamp}

📱 INFORMACIÓN DEL DISPOSITIVO:
• Dispositivo: ${deviceInfo.device}
• Plataforma: ${deviceInfo.platform}
• Batería: ${deviceInfo.battery}
• Red: ${deviceInfo.network}
• Usuario: ${currentUser?.displayName || currentUser?.email || 'Usuario'}

⚠️ DETONANTE DE ALERTA:
${origin === 'manual' ? '🔴 Botón SOS presionado manualmente' : 
  origin === 'auto_caida' ? '⚠️ Detección automática de caída' : 
  origin === 'voice' ? '🎤 Comando de voz activado' : 
  origin === 'stealth' ? '🕵️ Modo discreto - SOS oculto' : '🚨 Emergencia activada'}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚠️ ¡RESPUESTA AUTOMÁTICA!
⏰ Por favor contactar URGENTEMENTE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

SafeGuard AI - Protección 24/7`;

    let sentCount = 0;
    let whatsappSent = 0;
    let emailSent = 0;
    
    // Envío por WhatsApp
    if (whatsappEnabled && contacts.length > 0) {
        showNotification(`📱 Enviando alerta a ${contacts.length} contacto(s) por WhatsApp...`, "info");
        for (const contact of contacts) {
            if (contact.whatsapp) {
                await sendWhatsAppMessage(contact, message);
                whatsappSent++;
                sentCount++;
                await delay(800);
            }
        }
    }
    
    // Envío por Email
    if (gmailEnabled && contacts.length > 0) {
        showNotification(`📧 Enviando alerta a ${contacts.length} contacto(s) por Email...`, "info");
        for (const contact of contacts) {
            if (contact.email) {
                await sendEmailAlert(contact, message, mapsLink);
                emailSent++;
                sentCount++;
                await delay(500);
            }
        }
    }
    
    showAlertPanel(info.text, mapsLink, contacts.length, origin, sentCount, whatsappSent, emailSent);
    
    // Sonido de alerta
    try {
        const audio = new Audio('https://www.soundjay.com/misc/sounds/bell-ringing-05.mp3');
        audio.volume = 0.5;
        audio.play().catch(e => console.log("Audio necesita interacción"));
    } catch(e) {}
    
    setTimeout(() => { isSendingSos = false; }, 5000);
}

function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

async function sendWhatsAppMessage(contact, message) {
    const phone = contact.whatsapp.replace(/\D/g, '');
    if (!phone || phone.length < 10) {
        showNotification(`⚠️ Número inválido para ${contact.name}`, "warning");
        return;
    }
    
    // Abrir WhatsApp
    const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, '_blank');
    showNotification(`📱 WhatsApp abierto para ${contact.name}`, "info");
    
    // Recordatorio
    setTimeout(() => {
        showNotification(`⚠️ Recuerda presionar ENVIAR en WhatsApp para ${contact.name}`, "warning");
    }, 2000);
}

async function sendEmailAlert(contact, message, mapsLink) {
    if (!contact.email) return;
    
    const subject = `🚨 ALERTA DE EMERGENCIA - ${currentUser?.displayName || 'Usuario'} necesita ayuda`;
    const fullMessage = `${message}\n\n📍 Ver ubicación: ${mapsLink}\n\n---\nSafeGuard AI - Sistema de Protección Personal`;
    
    // Método 1: Intentar con EmailJS
    try {
        const result = await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
            to_email: contact.email,
            to_name: contact.name,
            user_name: currentUser?.displayName || "Usuario",
            message: fullMessage,
            location_link: mapsLink,
            timestamp: new Date().toLocaleString('es-ES'),
            title: `🚨 EMERGENCIA - ${currentUser?.displayName || 'Usuario'}`
        });
        console.log("EmailJS enviado:", result);
        showNotification(`✅ Email enviado a ${contact.name}`, "success");
        return;
    } catch (error) {
        console.log("EmailJS falló, usando mailto:", error);
    }
    
    // Método 2: Fallback - Abrir cliente de email nativo
    const mailtoUrl = `mailto:${contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(fullMessage)}`;
    window.open(mailtoUrl, '_blank');
    showNotification(`📧 Abriendo correo para ${contact.name} (envíalo manualmente)`, "info");
}

// ===== UBICACIÓN =====
function getCurrentLocation() {
    return new Promise((resolve) => {
        if (!navigator.geolocation) { 
            resolve(lastLocation || null); 
            return; 
        }
        navigator.geolocation.getCurrentPosition(
            (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
            (error) => {
                console.log("Error de geolocalización:", error);
                resolve(lastLocation || null);
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    });
}

function startLocationTracking() {
    if (!navigator.geolocation) return;
    navigator.geolocation.watchPosition(
        (pos) => { 
            lastLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude }; 
            updateMapLocation();
        },
        (error) => console.log("Error tracking:", error),
        { enableHighAccuracy: true, maximumAge: 30000 }
    );
}

// ===== MAPA =====
async function initAdvancedMap() {
    const loc = await getCurrentLocation();
    if (!loc || typeof L === 'undefined') {
        console.log("Mapa no disponible - sin ubicación o Leaflet no cargado");
        return;
    }
    
    if (mapInstance) mapInstance.remove();
    
    mapInstance = L.map('emergencyMap').setView([loc.lat, loc.lng], 15);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap contributors'
    }).addTo(mapInstance);
    
    const redIcon = L.icon({
        iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
        iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41]
    });
    
    userMarker = L.marker([loc.lat, loc.lng], { icon: redIcon }).addTo(mapInstance);
    userMarker.bindPopup('📍 ¡TÚ ESTÁS AQUÍ!').openPopup();
    
    document.getElementById('shareLocationBtn')?.addEventListener('click', () => {
        navigator.clipboard.writeText(`https://maps.google.com/?q=${loc.lat},${loc.lng}`);
        showNotification("📍 Ubicación copiada al portapapeles", "success");
    });
    
    document.getElementById('findRouteBtn')?.addEventListener('click', () => findRouteToHome(loc));
    document.getElementById('nearbyHospitalsBtn')?.addEventListener('click', () => findNearbyPlaces('hospital'));
    document.getElementById('nearbyPoliceBtn')?.addEventListener('click', () => findNearbyPlaces('police'));
}

async function findRouteToHome(currentLoc) {
    if (!currentLoc) { showNotification("📍 No se pudo obtener ubicación", "error"); return; }
    if (routingControl) routingControl.remove();
    
    const homeInput = prompt("🏠 Ingresa tu dirección de destino:");
    if (!homeInput) return;
    
    let homeCoords;
    if (homeInput.includes(',')) {
        const parts = homeInput.split(',');
        homeCoords = { lat: parseFloat(parts[0]), lng: parseFloat(parts[1]) };
    } else {
        showNotification("Buscando dirección...", "info");
        try {
            const response = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(homeInput)}&format=json&limit=1`);
            const data = await response.json();
            if (data.length === 0) { showNotification("Dirección no encontrada", "error"); return; }
            homeCoords = { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
        } catch(e) {
            showNotification("Error buscando dirección", "error");
            return;
        }
    }
    
    routingControl = L.Routing.control({
        waypoints: [L.latLng(currentLoc.lat, currentLoc.lng), L.latLng(homeCoords.lat, homeCoords.lng)],
        routeWhileDragging: true,
        lineOptions: { styles: [{ color: '#ff4757', weight: 4 }] }
    }).addTo(mapInstance);
    
    showNotification("✅ Ruta calculada correctamente", "success");
}

async function findNearbyPlaces(type) {
    const loc = await getCurrentLocation();
    if (!loc) { showNotification("📍 Activa GPS para buscar lugares cercanos", "error"); return; }
    
    const placeNames = { hospital: "hospital", police: "comisaría" };
    try {
        const response = await fetch(`https://nominatim.openstreetmap.org/search?q=${placeNames[type]}&format=json&limit=10&bounded=1&viewbox=${loc.lng-0.05},${loc.lat-0.05},${loc.lng+0.05},${loc.lat+0.05}`);
        const data = await response.json();
        
        if (data.length === 0) { showNotification("No se encontraron lugares cercanos", "warning"); return; }
        
        const icon = type === 'hospital' ? '🏥' : '👮';
        data.forEach(place => {
            const marker = L.marker([parseFloat(place.lat), parseFloat(place.lon)]).addTo(mapInstance);
            marker.bindPopup(`${icon} ${place.display_name.substring(0, 100)}`);
        });
        showNotification(`📍 ${data.length} ${type === 'hospital' ? 'hospitales' : 'comisarías'} encontrados`, "success");
    } catch(e) {
        showNotification("Error buscando lugares", "error");
    }
}

function updateMapLocation() {
    if (mapInstance && lastLocation && userMarker) {
        mapInstance.setView([lastLocation.lat, lastLocation.lng]);
        userMarker.setLatLng([lastLocation.lat, lastLocation.lng]);
    }
}

// ===== CHATBOT =====
function initChatbot() {
    const chatInput = document.getElementById('chatInput');
    const sendBtn = document.getElementById('sendChatBtn');
    const voiceChatBtn = document.getElementById('voiceChatBtn');
    const chatMessages = document.getElementById('chatMessages');
    const typingIndicator = document.getElementById('typingIndicator');
    if (!chatInput || !sendBtn) return;

    function addMessage(text, isUser) {
        const div = document.createElement('div');
        div.className = isUser ? 'user-message' : 'bot-message';
        div.innerHTML = isUser ? 
            `<div class="message-bubble">${escapeHtml(text)}</div>` : 
            `<i class="fas fa-robot"></i><div class="message-bubble" style="white-space: pre-line;">${escapeHtml(text)}</div>`;
        chatMessages.appendChild(div);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    async function getAIResponse(message) {
        const lowerMsg = message.toLowerCase();
        if (lowerMsg.includes('médic') || lowerMsg.includes('ambulancia') || lowerMsg.includes('hospital')) return aiResponses.medical;
        if (lowerMsg.includes('fuego') || lowerMsg.includes('incendio') || lowerMsg.includes('quem')) return aiResponses.fire;
        if (lowerMsg.includes('peligro') || lowerMsg.includes('robo') || lowerMsg.includes('asalt') || lowerMsg.includes('violencia')) return aiResponses.security;
        if (lowerMsg.includes('accidente') || lowerMsg.includes('choque') || lowerMsg.includes('choc')) return aiResponses.accident;
        if (lowerMsg.includes('natural') || lowerMsg.includes('terremoto') || lowerMsg.includes('inundación')) return aiResponses.natural;
        if (lowerMsg.includes('sos') || lowerMsg.includes('botón')) return "🔴 El botón SOS está en la pantalla principal. Presiónalo para enviar alerta a todos tus contactos de emergencia con tu ubicación en tiempo real.";
        if (lowerMsg.includes('contacto')) return "📱 Para agregar contactos de emergencia, ve a la pantalla principal y presiona '+ Agregar Contacto'. Puedes agregar números de WhatsApp y correos electrónicos.";
        return aiResponses.default;
    }

    async function sendUserMessage(message) {
        addMessage(message, true);
        typingIndicator.classList.remove('hidden');
        const response = await getAIResponse(message);
        typingIndicator.classList.add('hidden');
        addMessage(response, false);
    }

    sendBtn.onclick = async () => {
        const message = chatInput.value.trim();
        if (message) { await sendUserMessage(message); chatInput.value = ''; }
    };
    
    chatInput.onkeypress = (e) => { if (e.key === 'Enter') sendBtn.click(); };
    
    if (voiceChatBtn) {
        voiceChatBtn.onclick = () => {
            if (!('webkitSpeechRecognition' in window)) { showNotification("Voz no soportada en este navegador", "error"); return; }
            const recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
            recognition.lang = 'es-ES';
            recognition.onresult = (e) => {
                const text = e.results[0][0].transcript;
                chatInput.value = text;
                sendUserMessage(text);
                chatInput.value = '';
            };
            recognition.start();
            showNotification("🎤 Habla ahora...", "info");
        };
    }
}

function setupClearChat() {
    document.getElementById('clearChatBtn')?.addEventListener('click', () => {
        const chatMessages = document.getElementById('chatMessages');
        if (chatMessages) {
            chatMessages.innerHTML = '<div class="bot-message"><i class="fas fa-robot"></i><div class="message-bubble">Chat limpiado. ¿En qué puedo ayudarte?</div></div>';
        }
        showNotification("Chat limpiado", "info");
    });
}

// ===== DETECCIÓN DE MOVIMIENTOS =====
function initMotionDetection() {
    if (!window.DeviceMotionEvent) return;
    let lastShake = 0;
    window.addEventListener('devicemotion', (e) => {
        if (!motionEnabled) return;
        const acc = e.acceleration;
        if (!acc) return;
        const total = Math.abs(acc.x) + Math.abs(acc.y) + Math.abs(acc.z);
        if (total > 25 && Date.now() - lastShake > 5000) {
            lastShake = Date.now();
            showAutoSosOverlay("Movimiento brusco detectado (posible caída)");
        }
    });
}

function showAutoSosOverlay(reason) {
    const overlay = document.getElementById('autoSosOverlay');
    if (!overlay || isSendingSos) return;
    document.getElementById('sosReason').textContent = reason;
    overlay.classList.remove('hidden');
    let countdown = 10;
    const countdownSpan = document.getElementById('autoSosCountdown');
    countdownSpan.textContent = countdown;
    const timer = setInterval(() => {
        countdown--;
        countdownSpan.textContent = countdown;
        if (countdown <= 0) {
            clearInterval(timer);
            activateEmergency('auto_caida');
            overlay.classList.add('hidden');
        }
    }, 1000);
    document.getElementById('confirmSos').onclick = () => { clearInterval(timer); activateEmergency('auto_caida'); overlay.classList.add('hidden'); };
    document.getElementById('cancelSos').onclick = () => { clearInterval(timer); overlay.classList.add('hidden'); showNotification("Alerta cancelada", "info"); };
}

// ===== COMANDOS DE VOZ =====
function initVoiceCommands() {
    const voiceBtn = document.getElementById('voiceButton');
    if (!('webkitSpeechRecognition' in window)) { 
        if (voiceBtn) voiceBtn.style.opacity = '0.5'; 
        showNotification("Comandos de voz no soportados en este navegador", "warning");
        return; 
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    speechRecognition = new SpeechRecognition();
    speechRecognition.lang = 'es-ES';
    speechRecognition.continuous = false;
    
    voiceBtn.onclick = () => {
        if (isListening) { 
            speechRecognition.stop(); 
            isListening = false; 
            voiceBtn.style.background = '';
            voiceBtn.style.color = 'white';
        } else { 
            speechRecognition.start(); 
            isListening = true; 
            voiceBtn.style.background = '#ff4757';
            voiceBtn.style.color = 'white';
            showNotification("🎤 Escuchando... Di un comando", "info"); 
        }
    };
    
    speechRecognition.onresult = (e) => {
        const cmd = e.results[0][0].transcript.toLowerCase();
        showNotification(`📢 Comando reconocido: "${cmd}"`, "success");
        
        if (cmd.includes('mapa') || cmd.includes('ubicación')) { 
            switchScreen('mapScreen'); 
        } else if (cmd.includes('sos') || cmd.includes('emergencia') || cmd.includes('ayuda')) { 
            activateEmergency('voice'); 
        } else if (cmd.includes('modo discreto') || cmd.includes('calculadora')) { 
            document.getElementById('stealthButton')?.click(); 
        } else if (cmd.includes('chat') || cmd.includes('asistente')) { 
            switchScreen('chatbotScreen'); 
        } else if (cmd.includes('llamada') || cmd.includes('teléfono')) { 
            switchScreen('callSimulatorScreen'); 
        } else if (cmd.includes('médica') || cmd.includes('ambulancia')) { 
            currentEmergencyType = 'medical'; 
            document.querySelectorAll('.emergency-type').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.type === 'medical');
            });
            showNotification("Tipo: Emergencia Médica", "success"); 
        } else if (cmd.includes('incendio') || cmd.includes('fuego')) { 
            currentEmergencyType = 'fire'; 
            document.querySelectorAll('.emergency-type').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.type === 'fire');
            });
            showNotification("Tipo: Incendio", "success"); 
        } else if (cmd.includes('peligro') || cmd.includes('robo') || cmd.includes('asalt')) { 
            currentEmergencyType = 'security'; 
            document.querySelectorAll('.emergency-type').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.type === 'security');
            });
            showNotification("Tipo: Peligro/Seguridad", "success"); 
        } else if (cmd.includes('contactos')) { 
            showNotification(`Tienes ${contacts.length} contactos de emergencia`, "info"); 
        } else { 
            showNotification("Comando no reconocido. Prueba: mapa, sos, chat, llamada", "warning"); 
        }
        
        speechRecognition.stop(); 
        isListening = false; 
        voiceBtn.style.background = '';
    };
    
    speechRecognition.onerror = (e) => {
        console.log("Error de voz:", e.error);
        isListening = false;
        voiceBtn.style.background = '';
        showNotification("No se entendió el comando, intenta de nuevo", "warning");
    };
}

// ===== MODO DISCRETO =====
function setupStealthMode() {
    const stealthBtn = document.getElementById('stealthButton');
    if (!stealthBtn) return;
    
    stealthBtn.addEventListener('click', () => {
        const overlay = document.getElementById('stealthOverlay');
        if (!overlay) return;
        
        overlay.classList.remove('hidden');
        let currentExpression = '';
        const display = document.getElementById('calcDisplay');
        if (display) display.value = '0';
        
        const calcBtns = document.querySelectorAll('.calc-btn');
        calcBtns.forEach(btn => {
            btn.removeEventListener('click', btn._handler);
            btn._handler = () => {
                const val = btn.dataset.val;
                if (!display) return;
                
                if (val === 'C') {
                    currentExpression = '';
                    display.value = '0';
                } else if (val === '=') {
                    try {
                        if (currentExpression) {
                            const result = Function('"use strict";return (' + currentExpression + ')')();
                            currentExpression = result.toString();
                            display.value = currentExpression;
                        }
                    } catch(e) {
                        display.value = 'Error';
                        currentExpression = '';
                    }
                } else {
                    if (display.value === '0' && !isNaN(val)) {
                        currentExpression = val;
                    } else {
                        currentExpression += val;
                    }
                    display.value = currentExpression;
                }
            };
            btn.addEventListener('click', btn._handler);
        });
        
        const exitBtn = document.getElementById('exitCalc');
        if (exitBtn) {
            exitBtn.removeEventListener('click', exitBtn._handler);
            exitBtn._handler = () => {
                overlay.classList.add('hidden');
                if (display) display.value = '0';
                currentExpression = '';
            };
            exitBtn.addEventListener('click', exitBtn._handler);
        }
        
        const stealthSos = document.getElementById('stealthSosBtn');
        if (stealthSos) {
            stealthSos.removeEventListener('click', stealthSos._handler);
            stealthSos._handler = () => {
                overlay.classList.add('hidden');
                activateEmergency('stealth');
            };
            stealthSos.addEventListener('click', stealthSos._handler);
        }
    });
}

// ===== SIMULACIÓN DE LLAMADA =====
function initCallSimulator() {
    const emergencyCallBtn = document.getElementById('emergencyCallBtn');
    const fakeCallBtn = document.getElementById('fakeCallBtn');
    const endCallBtn = document.getElementById('endCallBtn');
    
    ringtoneAudio = new Audio();
    ringtoneAudio.src = 'https://www.soundjay.com/misc/sounds/old-phone-ringtone-01.mp3';
    
    if (emergencyCallBtn) emergencyCallBtn.onclick = () => startCall('emergency');
    if (fakeCallBtn) fakeCallBtn.onclick = () => startCall('fake');
    if (endCallBtn) endCallBtn.onclick = () => endCall();
}

function playRingtone() {
    if (!ringtoneAudio) return;
    ringtoneAudio.currentTime = 0;
    ringtoneAudio.loop = true;
    ringtoneAudio.volume = 0.7;
    
    const playPromise = ringtoneAudio.play();
    if (playPromise !== undefined) {
        playPromise.catch(error => {
            console.log("Audio necesita interacción del usuario");
            if (navigator.vibrate) {
                let vibrateInterval = setInterval(() => {
                    if (isCallActive) navigator.vibrate([1000, 500]);
                    else clearInterval(vibrateInterval);
                }, 3000);
            }
        });
    }
}

function stopRingtone() {
    if (ringtoneAudio) {
        ringtoneAudio.pause();
        ringtoneAudio.currentTime = 0;
        ringtoneAudio.loop = false;
    }
}

function startCall(type) {
    if (isCallActive) {
        showNotification("Ya hay una llamada activa", "warning");
        return;
    }
    isCallActive = true;
    callSeconds = 0;
    
    const callStatusText = document.getElementById('callStatusText');
    const callSubtext = document.getElementById('callSubtext');
    const callAnimation = document.getElementById('callAnimation');
    const callTimer = document.getElementById('callTimer');
    const callMessageDiv = document.getElementById('callMessage');
    const emergencyBtn = document.getElementById('emergencyCallBtn');
    const fakeBtn = document.getElementById('fakeCallBtn');
    const endBtn = document.getElementById('endCallBtn');
    
    if (emergencyBtn) emergencyBtn.style.display = 'none';
    if (fakeBtn) fakeBtn.style.display = 'none';
    if (endBtn) endBtn.classList.remove('hidden');
    if (callTimer) callTimer.classList.remove('hidden');
    if (callMessageDiv) {
        callMessageDiv.style.display = 'block';
        callMessageDiv.innerHTML = '';
    }
    
    if (callTimerInterval) clearInterval(callTimerInterval);
    callTimerInterval = setInterval(() => {
        if (isCallActive) {
            callSeconds++;
            const mins = Math.floor(callSeconds / 60);
            const secs = callSeconds % 60;
            if (callTimer) callTimer.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        }
    }, 1000);
    
    if (type === 'emergency') {
        if (callStatusText) callStatusText.textContent = '📞 LLAMADA REAL - 911';
        if (callSubtext) callSubtext.textContent = 'Conectando con servicios de emergencia...';
        showNotification("🔴 Llamada de emergencia iniciada", "warning");
        setTimeout(() => {
            window.location.href = 'tel:911';
        }, 2000);
    } else {
        if (callStatusText) callStatusText.textContent = '🔊 LLAMADA ENTRANTE';
        if (callSubtext) callSubtext.textContent = 'Teléfono sonando...';
        if (callAnimation) callAnimation.style.animation = 'ring 0.8s infinite';
        
        playRingtone();
        if (navigator.vibrate) navigator.vibrate([1000, 500, 1000, 500, 1000]);
        
        setTimeout(() => {
            if (isCallActive) {
                stopRingtone();
                if (callStatusText) callStatusText.textContent = '🔊 EN LLAMADA';
                if (callSubtext) callSubtext.textContent = 'Conversación de seguridad activa';
                if (callAnimation) callAnimation.style.animation = '';
                startFakeConversation();
            }
        }, 5000);
    }
}

function startFakeConversation() {
    if (!isCallActive) return;
    
    const callMessageDiv = document.getElementById('callMessage');
    if (!callMessageDiv) return;
    
    const messages = [
        { sender: 'operator', text: '¿Aló? ¿Quién habla?', delay: 2000 },
        { sender: 'user', text: 'Hola, soy yo, ¿puedes venir a buscarme?', delay: 5000 },
        { sender: 'operator', text: 'Claro, ¿dónde estás?', delay: 8000 },
        { sender: 'user', text: 'Estoy en la misma dirección de siempre, te espero', delay: 11000 },
        { sender: 'operator', text: 'Dame 10 minutos y llego', delay: 14000 },
        { sender: 'user', text: 'Perfecto, te espero, gracias', delay: 17000 },
        { sender: 'operator', text: 'Cuídate, ya voy', delay: 20000 }
    ];
    
    let msgIndex = 0;
    
    function showNextMessage() {
        if (!isCallActive || msgIndex >= messages.length) return;
        const msg = messages[msgIndex];
        const msgBubble = document.createElement('div');
        msgBubble.className = `message-bubble ${msg.sender === 'operator' ? 'incoming' : 'outgoing'}`;
        const icon = msg.sender === 'operator' ? '📞 ' : '👤 ';
        msgBubble.innerHTML = `${icon} ${msg.text}`;
        callMessageDiv.appendChild(msgBubble);
        msgBubble.scrollIntoView({ behavior: 'smooth' });
        msgIndex++;
        if (msgIndex < messages.length) {
            setTimeout(showNextMessage, messages[msgIndex].delay - messages[msgIndex-1].delay);
        }
    }
    
    setTimeout(showNextMessage, 1000);
}

function endCall() {
    isCallActive = false;
    stopRingtone();
    
    if (callTimerInterval) clearInterval(callTimerInterval);
    
    const callStatusText = document.getElementById('callStatusText');
    const callSubtext = document.getElementById('callSubtext');
    const callAnimation = document.getElementById('callAnimation');
    const callTimer = document.getElementById('callTimer');
    const callMessageDiv = document.getElementById('callMessage');
    const emergencyBtn = document.getElementById('emergencyCallBtn');
    const fakeBtn = document.getElementById('fakeCallBtn');
    const endBtn = document.getElementById('endCallBtn');
    
    if (callStatusText) callStatusText.textContent = 'Llamada Finalizada';
    if (callSubtext) callSubtext.textContent = 'Presiona un botón para iniciar nueva llamada';
    if (callAnimation) callAnimation.style.animation = '';
    if (callTimer) callTimer.classList.add('hidden');
    if (callMessageDiv) {
        setTimeout(() => {
            if (callMessageDiv) callMessageDiv.innerHTML = '';
        }, 2000);
    }
    if (emergencyBtn) emergencyBtn.style.display = 'flex';
    if (fakeBtn) fakeBtn.style.display = 'flex';
    if (endBtn) endBtn.classList.add('hidden');
    
    if (navigator.vibrate) navigator.vibrate(0);
    showNotification("📞 Llamada finalizada", "info");
}

// ===== CONTACTOS =====
function renderContacts() {
    const container = document.getElementById('contactsList');
    if (!container) return;
    if (contacts.length === 0) {
        container.innerHTML = '<div class="empty-state"><i class="fas fa-users"></i><br>No hay contactos<br><small>Agrega contactos para recibir alertas</small></div>';
        return;
    }
    container.innerHTML = contacts.map((c, i) => `
        <div class="contact-item">
            <div>
                <strong>${escapeHtml(c.name)}</strong><br>
                ${c.whatsapp ? `<small><i class="fab fa-whatsapp"></i> ${c.whatsapp}</small><br>` : ''}
                ${c.email ? `<small><i class="fas fa-envelope"></i> ${c.email}</small>` : ''}
            </div>
            <button class="delete-contact" onclick="window.deleteContact(${i})"><i class="fas fa-trash"></i></button>
        </div>
    `).join('');
    updateStats();
}

function addNewContact() {
    if (contacts.length >= 15) { showNotification("Máximo 15 contactos permitidos", "warning"); return; }
    const name = prompt("📝 Nombre del contacto:");
    if (!name) return;
    const whatsapp = prompt("📱 Número de WhatsApp (internacional, ej: 521234567890) - Opcional:");
    const email = prompt("📧 Correo electrónico - Opcional:");
    
    if ((!whatsapp || !whatsapp.trim()) && (!email || !email.trim())) { 
        showNotification("Debes proporcionar al menos WhatsApp o Email", "error"); 
        return; 
    }
    
    // Validar formato de email
    if (email && email.trim()) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email.trim())) {
            showNotification("Formato de email inválido", "error");
            return;
        }
    }
    
    contacts.push({ 
        name: name.trim(), 
        whatsapp: whatsapp?.trim() || null, 
        email: email?.trim() || null 
    });
    saveUserDataLocal();
    renderContacts();
    showNotification(`✅ ${name} agregado a contactos de emergencia`, "success");
}

window.deleteContact = (index) => { 
    const name = contacts[index].name;
    contacts.splice(index, 1); 
    saveUserDataLocal(); 
    renderContacts();
    showNotification(`❌ ${name} eliminado de contactos`, "info");
};

function setupContactButton() { 
    document.getElementById('addContactBtn').onclick = addNewContact; 
}

// ===== CONFIGURACIÓN TOGGLES =====
function setupToggles() {
    document.getElementById('whatsappToggle')?.addEventListener('click', () => {
        whatsappEnabled = !whatsappEnabled;
        document.getElementById('whatsappToggle').classList.toggle('active', whatsappEnabled);
        showNotification(`WhatsApp ${whatsappEnabled ? 'activado' : 'desactivado'}`, "info");
        saveUserDataLocal();
    });
    document.getElementById('gmailToggle')?.addEventListener('click', () => {
        gmailEnabled = !gmailEnabled;
        document.getElementById('gmailToggle').classList.toggle('active', gmailEnabled);
        showNotification(`Email ${gmailEnabled ? 'activado' : 'desactivado'}`, "info");
        saveUserDataLocal();
    });
    document.getElementById('motionToggle')?.addEventListener('click', () => {
        motionEnabled = !motionEnabled;
        document.getElementById('motionToggle').classList.toggle('active', motionEnabled);
        showNotification(`Detección de caídas ${motionEnabled ? 'activada' : 'desactivada'}`, "info");
        saveUserDataLocal();
    });
}

// ===== UTILIDADES =====
function switchScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(screenId)?.classList.add('active');
    if (screenId === 'mapScreen') setTimeout(initAdvancedMap, 100);
}

function setupNavigation() {
    document.querySelectorAll('.back-button').forEach(btn => {
        btn.addEventListener('click', () => {
            const screen = btn.dataset.screen;
            if (screen) switchScreen(screen);
        });
    });
    document.getElementById('chatbotButton').onclick = () => switchScreen('chatbotScreen');
    document.getElementById('mapButton').onclick = () => switchScreen('mapScreen');
    document.getElementById('callSimulatorBtn').onclick = () => switchScreen('callSimulatorScreen');
    setupStealthMode();
}

function setupCloseAlertButton() { 
    document.getElementById('closeAlertBtn').onclick = () => 
        document.getElementById('alertPanel').classList.add('hidden'); 
}

function showNotification(msg, type = 'info') {
    const n = document.createElement('div');
    n.className = 'notification';
    const icon = type === 'success' ? '✅' : type === 'error' ? '❌' : type === 'warning' ? '⚠️' : 'ℹ️';
    n.innerHTML = `${icon} ${msg}`;
    document.body.appendChild(n);
    setTimeout(() => { 
        n.style.opacity = '0';
        n.style.transform = 'translateX(-50%) translateY(20px)';
        setTimeout(() => n.remove(), 300); 
    }, 3500);
}

function showAlertPanel(type, link, count, origin, sentCount, whatsappSent, emailSent) {
    document.getElementById('alertContent').innerHTML = `
        <div><strong>🚨 Tipo:</strong> ${type}</div>
        <div><strong>🕐 Hora:</strong> ${new Date().toLocaleString()}</div>
        <div><strong>📍 Origen:</strong> ${origin === 'manual' ? 'Botón SOS' : origin === 'auto_caida' ? 'Detección de caída' : origin === 'voice' ? 'Comando de voz' : 'Modo discreto'}</div>
        <div><strong>👥 Contactos:</strong> ${count}</div>
        <div><strong>📱 WhatsApp enviados:</strong> ${whatsappSent || 0}</div>
        <div><strong>📧 Emails enviados:</strong> ${emailSent || 0}</div>
        <div><strong>📊 Total alertas:</strong> ${sentCount}</div>
        <div><strong>⚙️ WhatsApp:</strong> ${whatsappEnabled ? '✅ Activado' : '❌ Desactivado'}</div>
        <div><strong>⚙️ Email:</strong> ${gmailEnabled ? '✅ Activado' : '❌ Desactivado'}</div>
        <div style="margin-top: 10px;"><a href="${link}" target="_blank" style="color:#fff; text-decoration:underline;">📍 Ver ubicación en Google Maps</a></div>
    `;
    document.getElementById('alertPanel').classList.remove('hidden');
    setTimeout(() => document.getElementById('alertPanel').classList.add('hidden'), 15000);
}

function escapeHtml(text) { 
    const div = document.createElement('div'); 
    div.textContent = text; 
    return div.innerHTML; 
}

// Mostrar en consola que todo está listo
console.log("✅ SafeGuard AI - Versión sin Firestore cargada correctamente");
console.log("📱 Funciones: Chat IA | Mapa con rutas | Voz avanzada | Modo Discreto | Llamada Realista | Alertas Multi-canal");
console.log("💾 Datos guardados en localStorage - No requiere Firestore");