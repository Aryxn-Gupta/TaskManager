import {
  AUTH_API,
  TASKS_API,
  escapeHtml,
  getAuthHeaders,
  getToken,
  logout
} from "./api.js";

if (!getToken()) {
  window.location = "index.html";
}

let currentPage = 1;
const limit = 5;

async function loadTasks(page = 1) {
  currentPage = page;

  const status = document.getElementById("filterStatus").value;
  const priority = document.getElementById("filterPriority").value;
  const type = document.getElementById("filterType").value;
  const startDate = document.getElementById("filterStart").value;
  const endDate = document.getElementById("filterEnd").value;
  const search = document.getElementById("filterSearch").value;

  const params = new URLSearchParams({
    status,
    priority,
    type,
    startDate,
    endDate,
    search,
    page,
    limit
  });

  try {
    const res = await fetch(`${TASKS_API}?${params.toString()}`, {
      headers: getAuthHeaders()
    });

    if (res.status === 401) {
      logout();
      return;
    }

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      alert(err.message || "Failed to load tasks");
      return;
    }

    const data = await res.json();
    const tasks = data.tasks || [];
    const taskList = document.getElementById("taskList");
    taskList.innerHTML = "";

    if (tasks.length === 0) {
      taskList.innerHTML = "<p>No tasks found.</p>";
    }

    tasks.forEach((t) => {
      const safeTitle = escapeHtml(t.title);
      const safeDesc = escapeHtml(t.description);
      const safeStatus = escapeHtml(t.status);
      const safePriority = escapeHtml(t.priority);
      const safeType = escapeHtml(t.type);
      const safeAssignee = escapeHtml(t.assignedTo?.name || "None");
      const taskId = Number(t.id);

      taskList.innerHTML += `
        <div class="task">
          <h4>${safeTitle}</h4>
          <p>${safeDesc}</p>
          <p>Type: ${safeType} | Status: ${safeStatus} | Priority: ${safePriority}</p>
          <p>Assigned To: ${safeAssignee}</p>
          ${
            t.status !== "Completed"
              ? `<button onclick="completeTask(${taskId})">Complete</button>`
              : ""
          }
          ${
            t.isOwner
              ? `<button onclick="deleteTask(${taskId})" class="btn-danger">Delete</button>`
              : ""
          }
        </div>
      `;
    });

    renderPagination(data.totalPages || 0);
  } catch (err) {
    console.error("Failed to load tasks:", err);
  }
}

function renderPagination(totalPages) {
  const container = document.getElementById("pagination");
  container.innerHTML = "";

  if (totalPages <= 1) return;

  container.innerHTML += `
    <button onclick="loadTasks(${currentPage - 1})" ${
      currentPage === 1 ? "disabled" : ""
    }>Prev</button>
  `;

  for (let i = 1; i <= totalPages; i++) {
    container.innerHTML += `
      <button class="${i === currentPage ? "active" : ""}" onclick="loadTasks(${i})">${i}</button>
    `;
  }

  container.innerHTML += `
    <button onclick="loadTasks(${currentPage + 1})" ${
      currentPage === totalPages ? "disabled" : ""
    }>Next</button>
  `;
}

function applyFilters() {
  loadTasks(1);
}

function resetFilters() {
  document.getElementById("filterStatus").value = "";
  document.getElementById("filterPriority").value = "";
  document.getElementById("filterType").value = "";
  document.getElementById("filterStart").value = "";
  document.getElementById("filterEnd").value = "";
  document.getElementById("filterSearch").value = "";
  loadTasks(1);
}

async function addTask() {
  const titleEl = document.getElementById("title");
  const title = titleEl.value.trim();
  if (!title) {
    alert("Task name is required");
    return;
  }

  const descEl = document.getElementById("description");
  const typeEl = document.getElementById("type");
  const priorityEl = document.getElementById("priority");
  const startEl = document.getElementById("startDate");
  const endEl = document.getElementById("endDate");
  const assignEl = document.getElementById("assignUser");

  const res = await fetch(TASKS_API, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      title,
      description: descEl.value,
      type: typeEl.value,
      priority: priorityEl.value,
      startDate: startEl.value,
      endDate: endEl.value,
      assignedToId: assignEl.value || null
    })
  });

  if (res.status === 401) {
    logout();
    return;
  }

  if (!res.ok) {
    const err = await res.json();
    alert(err.message || "Failed to add task");
    return;
  }

  titleEl.value = "";
  descEl.value = "";
  startEl.value = "";
  endEl.value = "";
  assignEl.value = "";
  loadTasks(1);
}

async function completeTask(id) {
  const res = await fetch(`${TASKS_API}/${id}`, {
    method: "PUT",
    headers: getAuthHeaders()
  });

  if (res.status === 401) {
    logout();
    return;
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    alert(err.message || "Failed to complete task");
    return;
  }

  loadTasks(currentPage);
}

async function deleteTask(id) {
  if (!confirm("Delete this task?")) return;

  const res = await fetch(`${TASKS_API}/${id}`, {
    method: "DELETE",
    headers: getAuthHeaders()
  });

  if (res.status === 401) {
    logout();
    return;
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    alert(err.message || "Failed to delete task");
    return;
  }

  loadTasks(currentPage);
}

async function loadUsers() {
  try {
    const res = await fetch(`${AUTH_API}/users`, {
      headers: getAuthHeaders()
    });

    if (res.status === 401) {
      logout();
      return;
    }

    const users = await res.json();
    const select = document.getElementById("assignUser");
    select.innerHTML = `<option value="">Select User</option>`;

    users.forEach((user) => {
      const option = document.createElement("option");
      option.value = user.id;
      option.textContent = user.name;
      select.appendChild(option);
    });
  } catch (err) {
    console.error("User load error:", err);
  }
}

window.logout = logout;
window.loadTasks = loadTasks;
window.applyFilters = applyFilters;
window.resetFilters = resetFilters;
window.addTask = addTask;
window.completeTask = completeTask;
window.deleteTask = deleteTask;

loadUsers();
loadTasks();
