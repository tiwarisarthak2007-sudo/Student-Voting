import { db, auth } from '../firebase-config.js';
import { 
  signInWithEmailAndPassword, 
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";
import { 
  collection, 
  onSnapshot, 
  doc, 
  updateDoc,
  deleteDoc,
  addDoc
} from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";

// DOM Elements
const authSection = document.getElementById('authSection');
const dashboardSection = document.getElementById('dashboardSection');
const loginForm = document.getElementById('loginForm');
const emailInput = document.getElementById('emailInput');
const passwordInput = document.getElementById('passwordInput');
const authMessage = document.getElementById('authMessage');
const userStatus = document.getElementById('userStatus');
const logoutBtn = document.getElementById('logoutBtn');

// New Election Form
const createElectionForm = document.getElementById('createElectionForm');
const addCandidateBtn = document.getElementById('addCandidateBtn');
const candidateNameInput = document.getElementById('candidateName');
const candidatesListDiv = document.getElementById('candidatesList');
const electionsListDiv = document.getElementById('electionsList');

let currentUser = null;
let tempCandidates = [];
let activeUnsubscribes = [];

// Auth State Observer
onAuthStateChanged(auth, (user) => {
  if (user) {
    currentUser = user;
    userStatus.textContent = `Admin: ${user.email}`;
    authSection.classList.add('hidden');
    dashboardSection.classList.remove('hidden');
    logoutBtn.classList.remove('hidden');
    loadElections();
  } else {
    currentUser = null;
    userStatus.textContent = 'Not logged in';
    authSection.classList.remove('hidden');
    dashboardSection.classList.add('hidden');
    logoutBtn.classList.add('hidden');
    electionsListDiv.innerHTML = '';
    activeUnsubscribes.forEach(unsub => unsub());
    activeUnsubscribes = [];
  }
});

// Admin Authentication
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authMessage.textContent = 'Authenticating...';
  try {
    await signInWithEmailAndPassword(auth, emailInput.value.trim(), passwordInput.value);
    authMessage.textContent = '';
  } catch (err) {
    authMessage.textContent = "Access Denied: " + err.message;
  }
});

logoutBtn.addEventListener('click', () => signOut(auth));

// New Election Form Logic
addCandidateBtn.addEventListener('click', () => {
  const name = candidateNameInput.value.trim();
  if (!name) return;
  const id = 'cand_' + Date.now();
  tempCandidates.push({ id, name, photoUrl: '' });
  candidateNameInput.value = '';
  renderTempCandidates();
});

function renderTempCandidates() {
  candidatesListDiv.innerHTML = tempCandidates.map((c, i) => `
    <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(255,255,255,0.05); padding: 0.75rem 1rem; border: 1px solid var(--glass-border); margin-bottom: 0.5rem; border-radius: 0.5rem;">
      <span style="font-weight: 500;">${c.name}</span>
      <button type="button" class="btn btn-danger" style="padding: 0.25rem 0.75rem; font-size: 0.9rem;" onclick="removeCandidate(${i})">Remove</button>
    </div>
  `).join('');
}

window.removeCandidate = (index) => {
  tempCandidates.splice(index, 1);
  renderTempCandidates();
};

window.toggleElectionStatus = async (id, currentStatus) => {
  try {
     const newStatus = currentStatus === 'active' ? 'closed' : 'active';
     await updateDoc(doc(db, 'elections', id), { status: newStatus });
  } catch (err) {
     alert("Error updating status: " + err.message);
  }
};

window.deleteElection = async (id) => {
  if (confirm("Are you sure you want to delete this election entirely? This deletes the campaign and cannot be undone.")) {
    try {
      await deleteDoc(doc(db, 'elections', id));
    } catch (err) {
      alert("Error deleting election: " + err.message);
    }
  }
};

// Create Election Action
createElectionForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (tempCandidates.length < 2) {
    alert("Please add at least two candidates before creating the election.");
    return;
  }
  
  const title = document.getElementById('elTitle').value.trim();
  const desc = document.getElementById('elDesc').value.trim();
  const start = document.getElementById('elStartDate').value;
  const end = document.getElementById('elEndDate').value;

  const btn = createElectionForm.querySelector('button[type="submit"]');
  btn.disabled = true;
  btn.textContent = 'Creating...';

  try {
    await addDoc(collection(db, 'elections'), {
      title,
      description: desc,
      startDate: new Date(start),
      endDate: new Date(end),
      status: 'active',
      createdBy: currentUser.uid,
      candidates: tempCandidates
    });
    createElectionForm.reset();
    tempCandidates = [];
    renderTempCandidates();
    alert("Election created successfully!");
  } catch (err) {
    alert("Error creating election: " + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Create Election Campaign';
  }
});

function loadElections() {
  const unsub = onSnapshot(collection(db, 'elections'), (snapshot) => {
    electionsListDiv.innerHTML = '';
    
    if (snapshot.empty) {
       electionsListDiv.innerHTML = '<p style="color: var(--text-secondary); text-align: center; padding: 2rem;">No elections found. Create your first campaign above!</p>';
       return;
    }

    snapshot.forEach((electionDoc) => {
      const el = { id: electionDoc.id, ...electionDoc.data() };
      
      const elDiv = document.createElement('div');
      elDiv.className = 'glass-panel';
      elDiv.style.borderLeft = el.status === 'active' ? '4px solid #10b981' : '4px solid #ef4444';
      
      elDiv.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 1.5rem;">
          <div style="flex: 1; min-width: 250px;">
            <div style="display: flex; align-items: center; gap: 1rem; margin-bottom: 0.5rem;">
               <h3 style="font-size: 1.25rem;">${el.title}</h3>
               <span style="font-size: 0.75rem; font-weight: 600; padding: 0.25rem 0.5rem; background: ${el.status==='active'?'rgba(16, 185, 129, 0.2)':'rgba(239, 68, 68, 0.2)'}; color: ${el.status==='active'?'#34d399':'#f87171'}; border-radius: 9999px;">
                  ${el.status.toUpperCase()}
               </span>
            </div>
            <p style="color: var(--text-secondary); font-size: 0.95rem; margin-bottom: 1.5rem; line-height: 1.4;">${el.description}</p>
            <div id="admin-results-${el.id}" style="background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 0.75rem;">
              <p style="color: var(--text-secondary); font-size: 0.9rem;">Loading live polling results...</p>
            </div>
          </div>
          <div style="display: flex; flex-direction: column; gap: 0.75rem; min-width: 140px;">
            <button class="btn" style="background: ${el.status==='active'?'#f59e0b':'#10b981'}; width: 100%;" onclick="toggleElectionStatus('${el.id}', '${el.status}')">
              ${el.status === 'active' ? 'Close Voting' : 'Activate Election'}
            </button>
            <button class="btn btn-danger" style="width: 100%;" onclick="deleteElection('${el.id}')">Delete Campaign</button>
          </div>
        </div>
      `;
      electionsListDiv.appendChild(elDiv);

      // Load results in real-time
      loadResultsForAdmin(el);
    });
  });
  
  activeUnsubscribes.push(unsub);
}

function loadResultsForAdmin(election) {
  const unsub = onSnapshot(collection(db, 'elections', election.id, 'ballots'), (snapshot) => {
    const counts = {};
    (election.candidates || []).forEach(c => counts[c.id] = 0);
    
    let totalVotes = 0;
    snapshot.forEach(doc => {
      const data = doc.data();
      if (counts[data.candidateId] !== undefined) {
        counts[data.candidateId]++;
        totalVotes++;
      }
    });

    const resDiv = document.getElementById(`admin-results-${election.id}`);
    if (!resDiv) return;

    let resHtml = `<div style="display: flex; justify-content: space-between; margin-bottom: 1rem; border-bottom: 1px solid var(--glass-border); padding-bottom: 0.5rem;">
       <span style="font-weight: 600;">Election Results Summary</span>
       <span style="color: var(--accent); font-weight: 600;">${totalVotes} Total Votes</span>
    </div>`;
    
    (election.candidates || []).forEach(c => {
      let percent = totalVotes === 0 ? 0 : Math.round((counts[c.id] / totalVotes) * 100);
      resHtml += `
        <div style="margin-bottom: 0.75rem;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 0.25rem;">
             <span style="font-size: 0.95rem;">${c.name}</span>
             <span style="font-weight: 600;">${counts[c.id]} <span style="color: var(--text-secondary); font-size: 0.8rem; font-weight: 400;">(${percent}%)</span></span>
          </div>
          <div style="height: 6px; background: rgba(255,255,255,0.1); border-radius: 3px; overflow: hidden;">
             <div style="height: 100%; width: ${percent}%; background: var(--accent); border-radius: 3px; transition: width 0.5s ease-in-out;"></div>
          </div>
        </div>
      `;
    });
    resDiv.innerHTML = resHtml;
  });
  
  activeUnsubscribes.push(unsub);
}
