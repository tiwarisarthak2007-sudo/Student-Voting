import { db, auth } from '../firebase-config.js';
import { 
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  doc, 
  getDoc,
  setDoc
} from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";

const authSection = document.getElementById('authSection');
const dashboardSection = document.getElementById('dashboardSection');
const facialAuthSection = document.getElementById('facialAuthSection');
const facialAuthStatus = document.getElementById('facialAuthStatus');
const facialAuthError = document.getElementById('facialAuthError');
const webcam = document.getElementById('webcam');
const webcamCanvas = document.getElementById('webcamCanvas');
const googleSignInBtn = document.getElementById('googleSignInBtn');
const authMessage = document.getElementById('authMessage');
const provider = new GoogleAuthProvider();
const userStatus = document.getElementById('userStatus');
const logoutBtn = document.getElementById('logoutBtn');
const electionsContainer = document.getElementById('electionsContainer');

let currentUser = null;
let charts = {}; // Store chart instances by electionId
let activeUnsubscribes = []; // To easily clean up listeners on logout

// Auth State Observer
onAuthStateChanged(auth, async (user) => {
  if (user) {
    currentUser = user;
    userStatus.textContent = `Logged in as: ${user.email || 'User'}`;
    authSection.classList.add('hidden');
    logoutBtn.classList.remove('hidden');
    await startFacialAuthFlow();
  } else {
    currentUser = null;
    userStatus.textContent = 'Not logged in';
    authSection.classList.remove('hidden');
    dashboardSection.classList.add('hidden');
    facialAuthSection.classList.add('hidden');
    logoutBtn.classList.add('hidden');
    electionsContainer.innerHTML = '';
    
    // Stop the webcam feed aggressively on logout
    if (typeof stopWebcam === "function") stopWebcam();
    
    // Cleanup
    activeUnsubscribes.forEach(unsub => unsub());
    activeUnsubscribes = [];
    Object.values(charts).forEach(chart => chart.destroy());
    charts = {};
  }
});

// Authentication Handlers
if (googleSignInBtn) {
  googleSignInBtn.addEventListener('click', async () => {
    authMessage.style.color = 'var(--text-secondary)';
    authMessage.textContent = 'Opening Google Sign-In...';
    
    try {
      await signInWithPopup(auth, provider);
      authMessage.textContent = '';
    } catch (err) {
      authMessage.style.color = 'var(--danger)';
      authMessage.textContent = "Google Sign-In Error: " + err.message;
    }
  });
}

logoutBtn.addEventListener('click', () => signOut(auth));

// Core Voting Logic
function loadActiveElections() {
  const q = query(collection(db, 'elections'), where('status', '==', 'active'));
  
  const unsubElections = onSnapshot(q, (snapshot) => {
    electionsContainer.innerHTML = '';
    if (snapshot.empty) {
      electionsContainer.innerHTML = '<p style="color: var(--text-secondary); text-align: center; padding: 2rem;">No active elections currently.</p>';
      return;
    }
    
    snapshot.forEach((electionDoc) => {
      const election = { id: electionDoc.id, ...electionDoc.data() };
      renderElection(election);
    });
  });
  
  activeUnsubscribes.push(unsubElections);
}

function renderElection(election) {
  const elDiv = document.createElement('div');
  elDiv.className = 'glass-panel';
  elDiv.id = `election-card-${election.id}`;
  
  let candidatesHtml = (election.candidates || []).map(c => `
    <div class="candidate-card">
      <div style="display: flex; align-items: center; gap: 1rem;">
        ${c.photoUrl ? `<img src="${c.photoUrl}" alt="${c.name}" style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover;">` : ''}
        <span style="font-size: 1.1rem; font-weight: 500;">${c.name}</span>
      </div>
      <button class="btn vote-btn" data-candidate="${c.id}">Vote</button>
    </div>
  `).join('');

  elDiv.innerHTML = `
    <h3 style="font-size: 1.5rem; margin-bottom: 0.5rem; color: var(--accent);">${election.title}</h3>
    <p style="color: var(--text-secondary); margin-bottom: 1.5rem; line-height: 1.5;">${election.description}</p>
    
    <div id="candidates-${election.id}" class="candidate-list">
      ${candidatesHtml}
    </div>
    
    <div id="voted-state-${election.id}" class="hidden" style="margin-top: 1rem; padding: 1rem; background: rgba(16, 185, 129, 0.1); border-left: 4px solid #10b981; border-radius: 0.25rem;">
      <p style="color: #10b981; font-weight: 600;">✓ You have successfully cast your vote in this election.</p>
    </div>
    
    <div class="chart-container hidden" id="chart-container-${election.id}">
      <h4 style="margin-bottom: 1rem; text-align: center; color: var(--text-secondary);">Live Results</h4>
      <div style="position: relative; height: 250px;">
        <canvas id="chart-${election.id}"></canvas>
      </div>
    </div>
  `;
  
  electionsContainer.appendChild(elDiv);

  const voteBtns = elDiv.querySelectorAll('.vote-btn');
  voteBtns.forEach(btn => {
    btn.addEventListener('click', () => {
       const candidateId = btn.getAttribute('data-candidate');
       if(confirm("Are you sure you want to cast your vote? This action is permanent and cannot be undone.")) {
         castVote(election.id, candidateId);
       }
    });
  });

  checkVoteAndListen(election);
}

function checkVoteAndListen(election) {
  const ballotsRef = collection(db, 'elections', election.id, 'ballots');
  
  const unsubBallots = onSnapshot(ballotsRef, (snapshot) => {
    let userVoted = false;
    const voteCounts = {};
    (election.candidates || []).forEach(c => voteCounts[c.id] = 0);

    snapshot.forEach(doc => {
      if (doc.id === currentUser.uid) {
        userVoted = true;
      }
      const data = doc.data();
      if (voteCounts[data.candidateId] !== undefined) {
        voteCounts[data.candidateId]++;
      }
    });

    if (userVoted) {
      const candidatesDiv = document.getElementById(`candidates-${election.id}`);
      const votedStateDiv = document.getElementById(`voted-state-${election.id}`);
      const chartContainerDiv = document.getElementById(`chart-container-${election.id}`);
      
      if(candidatesDiv) candidatesDiv.classList.add('hidden');
      if(votedStateDiv) votedStateDiv.classList.remove('hidden');
      if(chartContainerDiv) chartContainerDiv.classList.remove('hidden');
      
      renderChart(election, voteCounts);
    }
  });

  activeUnsubscribes.push(unsubBallots);
}

function renderChart(election, voteCounts) {
  const canvasId = `chart-${election.id}`;
  const ctx = document.getElementById(canvasId);
  if (!ctx || !election.candidates) return;

  const labels = [];
  const data = [];
  
  // Sort candidates by votes dynamically for the chart
  const sortedCandidates = [...election.candidates].sort((a,b) => voteCounts[b.id] - voteCounts[a.id]);

  sortedCandidates.forEach(c => {
    labels.push(c.name);
    data.push(voteCounts[c.id] || 0);
  });

  if (charts[election.id]) {
    charts[election.id].data.labels = labels;
    charts[election.id].data.datasets[0].data = data;
    charts[election.id].update();
  } else {
    charts[election.id] = new window.Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Total Votes',
          data: data,
          backgroundColor: 'rgba(59, 130, 246, 0.8)',
          borderColor: 'rgba(59, 130, 246, 1)',
          borderWidth: 1,
          borderRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { 
            beginAtZero: true, 
            ticks: { precision: 0, color: '#94a3b8' },
            grid: { color: 'rgba(255, 255, 255, 0.05)' }
          },
          x: { 
            ticks: { color: '#f8fafc' },
            grid: { display: false }
          }
        },
        plugins: {
          legend: { display: false }
        }
      }
    });
  }
}

async function castVote(electionId, candidateId) {
  if (!currentUser) return;
  try {
    const ballotRef = doc(db, 'elections', electionId, 'ballots', currentUser.uid);
    await setDoc(ballotRef, {
      candidateId: candidateId,
      userId: currentUser.uid,
      votedAt: new Date()
    });
} catch (err) {
    alert("Error casting vote: " + err.message);
  }
}

// --- Facial Authentication Logic ---
let modelsLoaded = false;
let currentStream = null;

async function loadModels() {
  if (modelsLoaded) return;
  facialAuthStatus.textContent = 'Loading Biometric Models (this may take a moment)...';
  // Note: Model loading uses cdn.jsdelivr.net to fetch raw weights statically
  const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model/';
  await Promise.all([
    faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
    faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
    faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
  ]);
  modelsLoaded = true;
}

function startWebcam() {
  return new Promise((resolve, reject) => {
    navigator.mediaDevices.getUserMedia({ video: {} })
      .then(stream => {
        currentStream = stream;
        webcam.srcObject = stream;
        webcam.onloadedmetadata = () => resolve();
      })
      .catch(err => reject(err));
  });
}

function stopWebcam() {
  if (currentStream) {
    currentStream.getTracks().forEach(track => track.stop());
    webcam.srcObject = null;
    currentStream = null;
  }
}

async function startFacialAuthFlow() {
  facialAuthSection.classList.remove('hidden');
  facialAuthError.textContent = '';
  
  try {
    await loadModels();
    facialAuthStatus.textContent = 'Starting Webcam...';
    await startWebcam();
    
    // Validate if the user exists with a descriptor
    const userDocRef = doc(db, 'users', currentUser.uid);
    const userDoc = await getDoc(userDocRef);
    
    facialAuthStatus.textContent = 'Please look directly at the camera... Scanning...';
    
    // Buffer time for camera to initialize exposure
    await new Promise(r => setTimeout(r, 1500));
    
    const detection = await faceapi.detectSingleFace(webcam).withFaceLandmarks().withFaceDescriptor();
    
    if (!detection) {
      throw new Error("No face detected. Please ensure you are in a well-lit room facing the camera directly.");
    }
    
    const descriptorArray = Array.from(detection.descriptor);
    
    if (userDoc.exists() && userDoc.data().faceDescriptor) {
      // VERIFY PHASE
      facialAuthStatus.textContent = 'Verifying identity against profile...';
      const storedDescriptorArray = userDoc.data().faceDescriptor;
      const storedDescriptor = new Float32Array(storedDescriptorArray);
      
      const distance = faceapi.euclideanDistance(detection.descriptor, storedDescriptor);
      
      // 0.6 distance is the standard threshold for SSD Mobilenet V1
      if (distance < 0.6) {
        facialAuthStatus.textContent = 'Identity Verified! Unlocking Dashboard...';
        setTimeout(() => {
          stopWebcam();
          facialAuthSection.classList.add('hidden');
          dashboardSection.classList.remove('hidden');
          loadActiveElections();
        }, 1200);
      } else {
         throw new Error("Facial verification failed. Face does not match the registered voter for this account.");
      }
    } else {
      // FIRST-TIME REGISTER PHASE
      facialAuthStatus.textContent = 'First time login detected. Registering biometric profile securely...';
      await setDoc(userDocRef, { faceDescriptor: descriptorArray }, { merge: true });
      
      facialAuthStatus.textContent = 'Profile successfully registered! Unlocking Dashboard...';
      setTimeout(() => {
        stopWebcam();
        facialAuthSection.classList.add('hidden');
        dashboardSection.classList.remove('hidden');
        loadActiveElections();
      }, 1200);
    }
    
  } catch (err) {
    facialAuthStatus.textContent = '';
    facialAuthError.textContent = err.message;
    // Log out forcefully due to biometric rejection
    setTimeout(() => {
      signOut(auth);
    }, 4500);
  }
}

