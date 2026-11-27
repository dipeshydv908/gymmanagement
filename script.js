const today = new Date();
const todayText = formatDate(today);
const storageKeys = {
  members: "gym_members",
  plans: "gym_plans",
  memberships: "gym_memberships",
  payments: "gym_payments"
};

function getSavedData(key, startingData) {
  try {
    const saved = localStorage.getItem(key);
    if (saved === null) return startingData;
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : startingData;
  } catch (error) {
    localStorage.removeItem(key);
    return startingData;
  }
}

let members = getSavedData(storageKeys.members, []);
let plans = getSavedData(storageKeys.plans, [
  { id: "P001", name: "Monthly", duration: 30, price: 1000 },
  { id: "P002", name: "Quarterly", duration: 90, price: 2700 },
  { id: "P003", name: "Yearly", duration: 365, price: 9000 }
]);
let memberships = getSavedData(storageKeys.memberships, []);
let payments = getSavedData(storageKeys.payments, []);

function saveData() {
  try {
    localStorage.setItem(storageKeys.members, JSON.stringify(members));
    localStorage.setItem(storageKeys.plans, JSON.stringify(plans));
    localStorage.setItem(storageKeys.memberships, JSON.stringify(memberships));
    localStorage.setItem(storageKeys.payments, JSON.stringify(payments));
  } catch (error) {
    showMessage("Changes could not be saved in this browser.", true);
  }
}

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(dateText, days) {
  const parts = dateText.split("-").map(Number);
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  date.setDate(date.getDate() + Number(days));
  return formatDate(date);
}

function showMessage(text, isError) {
  const message = document.getElementById("message");
  message.textContent = text;
  message.classList.toggle("error", Boolean(isError));
  window.clearTimeout(showMessage.timer);
  showMessage.timer = window.setTimeout(function () {
    message.textContent = "";
    message.classList.remove("error");
  }, 3500);
}

function makeId(prefix, items) {
  let largestNumber = 0;
  items.forEach(function (item) {
    const number = Number(item.id.slice(prefix.length));
    if (Number.isFinite(number) && number > largestNumber) {
      largestNumber = number;
    }
  });
  return prefix + String(largestNumber + 1).padStart(3, "0");
}

function findMembership(memberId) {
  return memberships.find(function (membership) {
    return membership.memberId === memberId;
  });
}

function findPlan(planId) {
  return plans.find(function (plan) {
    return plan.id === planId;
  });
}

function isMembershipActive(membership) {
  return Boolean(membership && membership.expiryDate >= todayText);
}

function money(amount) {
  return "₹" + Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function addCell(row, value) {
  const cell = document.createElement("td");
  cell.textContent = value === undefined || value === null || value === "" ? "—" : value;
  row.appendChild(cell);
  return cell;
}

function addEmptyRow(tableBody, columnCount, message) {
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = columnCount;
  cell.className = "empty-row";
  cell.textContent = message;
  row.appendChild(cell);
  tableBody.appendChild(row);
}

function fillSelect(select, items, firstLabel, selectedId, labelMaker) {
  select.replaceChildren();
  const firstOption = document.createElement("option");
  firstOption.value = "";
  firstOption.textContent = firstLabel;
  select.appendChild(firstOption);

  items.forEach(function (item) {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = labelMaker(item);
    select.appendChild(option);
  });

  if (selectedId && items.some(function (item) { return item.id === selectedId; })) {
    select.value = selectedId;
  }
}

function renderMembers() {
  const tableBody = document.getElementById("members-table");
  const search = document.getElementById("member-search").value.trim().toLowerCase();
  tableBody.replaceChildren();

  const matchingMembers = members.filter(function (member) {
    const searchText = [member.id, member.name, member.email, member.phone].join(" ").toLowerCase();
    return searchText.includes(search);
  });

  if (matchingMembers.length === 0) {
    addEmptyRow(tableBody, 9, members.length ? "No matching members found." : "No members have been added.");
    return;
  }

  matchingMembers.forEach(function (member) {
    const row = document.createElement("tr");
    const membership = findMembership(member.id);
    const plan = membership ? findPlan(membership.planId) : null;
    addCell(row, member.id);
    addCell(row, member.name);
    addCell(row, member.age);
    addCell(row, member.gender);
    addCell(row, member.phone);
    addCell(row, member.email);
    addCell(row, member.address);
    addCell(row, plan ? plan.name : "No plan");

    const actions = document.createElement("td");
    actions.className = "actions";
    actions.appendChild(makeActionButton("Edit", "edit-member", member.id));
    actions.appendChild(makeActionButton("Delete", "delete-member", member.id, "delete"));
    row.appendChild(actions);
    tableBody.appendChild(row);
  });
}

function makeActionButton(label, action, id, extraClass) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "small-button" + (extraClass ? " " + extraClass : "");
  button.textContent = label;
  button.dataset.action = action;
  button.dataset.id = id;
  return button;
}

function renderPlans() {
  const tableBody = document.getElementById("plans-table");
  tableBody.replaceChildren();
  if (plans.length === 0) {
    addEmptyRow(tableBody, 5, "No plans have been added.");
  }

  plans.forEach(function (plan) {
    const row = document.createElement("tr");
    addCell(row, plan.id);
    addCell(row, plan.name);
    addCell(row, plan.duration + " days");
    addCell(row, money(plan.price));
    const actions = document.createElement("td");
    actions.className = "actions";
    actions.appendChild(makeActionButton("Edit", "edit-plan", plan.id));
    actions.appendChild(makeActionButton("Delete", "delete-plan", plan.id, "delete"));
    row.appendChild(actions);
    tableBody.appendChild(row);
  });
}

function renderMemberships() {
  const tableBody = document.getElementById("membership-table");
  tableBody.replaceChildren();
  if (members.length === 0) {
    addEmptyRow(tableBody, 6, "Add a member to track membership validity.");
    return;
  }

  members.forEach(function (member) {
    const membership = findMembership(member.id);
    const plan = membership ? findPlan(membership.planId) : null;
    const row = document.createElement("tr");
    addCell(row, member.name + " (" + member.id + ")");
    addCell(row, plan ? plan.name : "No plan");
    addCell(row, membership ? membership.startDate : "—");
    addCell(row, membership ? membership.expiryDate : "—");

    const statusCell = document.createElement("td");
    const status = document.createElement("span");
    const active = isMembershipActive(membership);
    status.className = "status " + (active ? "active" : "expired");
    status.textContent = active ? "Active" : "Expired";
    statusCell.appendChild(status);
    row.appendChild(statusCell);

    const actionCell = document.createElement("td");
    actionCell.appendChild(makeActionButton("Renew", "renew-membership", member.id));
    row.appendChild(actionCell);
    tableBody.appendChild(row);
  });
}

function renderPayments() {
  const tableBody = document.getElementById("payments-table");
  tableBody.replaceChildren();
  if (payments.length === 0) {
    addEmptyRow(tableBody, 6, "No payments have been recorded.");
    return;
  }

  payments.slice().reverse().forEach(function (payment) {
    const row = document.createElement("tr");
    addCell(row, payment.id);
    addCell(row, payment.memberName + " (" + payment.memberId + ")");
    addCell(row, payment.planName);
    addCell(row, money(payment.amount));
    addCell(row, payment.date);
    addCell(row, payment.method);
    tableBody.appendChild(row);
  });
}

function updateSelects() {
  const memberSelect = document.getElementById("member-plan");
  const selectedMemberPlan = memberSelect.value;
  fillSelect(memberSelect, plans, "Select a plan", selectedMemberPlan, function (plan) {
    return plan.name + " - " + money(plan.price);
  });

  const paymentPlan = document.getElementById("payment-plan");
  const selectedPaymentPlan = paymentPlan.value;
  fillSelect(paymentPlan, plans, "Select a plan", selectedPaymentPlan, function (plan) {
    return plan.name;
  });

  const paymentMember = document.getElementById("payment-member");
  const selectedMember = paymentMember.value;
  fillSelect(paymentMember, members, "Select a member", selectedMember, function (member) {
    return member.name + " (" + member.id + ")";
  });
}

function updateDashboard() {
  const activeCount = members.filter(function (member) {
    return isMembershipActive(findMembership(member.id));
  }).length;
  const expiredCount = members.length - activeCount;
  const totalPayments = payments.reduce(function (total, payment) {
    return total + Number(payment.amount);
  }, 0);

  document.getElementById("dashboard-members").textContent = members.length;
  document.getElementById("dashboard-active").textContent = activeCount;
  document.getElementById("dashboard-expired").textContent = expiredCount;
  document.getElementById("dashboard-payments").textContent = money(totalPayments);
  document.getElementById("report-members").textContent = members.length;
  document.getElementById("report-active").textContent = activeCount;
  document.getElementById("report-expired").textContent = expiredCount;
  document.getElementById("report-payments").textContent = money(totalPayments);
}

function renderAll() {
  updateSelects();
  renderMembers();
  renderPlans();
  renderMemberships();
  renderPayments();
  updateDashboard();
}

function openPage(pageName) {
  document.querySelectorAll(".page-section").forEach(function (section) {
    section.classList.toggle("current-page", section.id === pageName);
    section.hidden = section.id !== pageName;
  });
  document.querySelectorAll(".nav-button").forEach(function (button) {
    button.classList.toggle("active", button.dataset.page === pageName);
  });
  const activeButton = document.querySelector('.nav-button[data-page="' + pageName + '"]');
  document.getElementById("page-title").textContent = activeButton.textContent;
  document.getElementById("message").textContent = "";
}

function resetMemberForm() {
  document.getElementById("member-form").reset();
  document.getElementById("member-id").value = "";
  document.getElementById("member-form-title").textContent = "Add Member";
  document.getElementById("save-member-button").textContent = "Save Member";
  document.getElementById("member-form").hidden = true;
}

function resetPlanForm() {
  document.getElementById("plan-form").reset();
  document.getElementById("plan-id").value = "";
  document.getElementById("plan-form-title").textContent = "Add Plan";
  document.getElementById("save-plan-button").textContent = "Save Plan";
  document.getElementById("plan-form").hidden = true;
}

function addMember() {
  if (plans.length === 0) {
    showMessage("Add a membership plan before registering a member.", true);
    return;
  }

  const member = {
    id: makeId("M", members),
    name: document.getElementById("member-name").value.trim(),
    age: Number(document.getElementById("member-age").value),
    gender: document.getElementById("member-gender").value,
    phone: document.getElementById("member-phone").value.trim(),
    email: document.getElementById("member-email").value.trim(),
    address: document.getElementById("member-address").value.trim()
  };
  if (!member.name || !member.gender || !member.phone || !member.email || !member.address || member.age < 1) {
    showMessage("Complete all member fields with valid values.", true);
    return;
  }
  const planId = document.getElementById("member-plan").value;
  const plan = findPlan(planId);
  if (!plan) {
    showMessage("Choose a valid membership plan.", true);
    return;
  }

  members.push(member);
  memberships.push({
    memberId: member.id,
    planId: plan.id,
    startDate: todayText,
    expiryDate: addDays(todayText, plan.duration)
  });
  saveData();
  renderAll();
  resetMemberForm();
  showMessage("Member added successfully.");
}

function updateMember(memberId) {
  const member = members.find(function (item) { return item.id === memberId; });
  const plan = findPlan(document.getElementById("member-plan").value);
  if (!member || !plan) {
    showMessage("Member or plan could not be found.", true);
    return;
  }
  const name = document.getElementById("member-name").value.trim();
  const age = Number(document.getElementById("member-age").value);
  const gender = document.getElementById("member-gender").value;
  const phone = document.getElementById("member-phone").value.trim();
  const email = document.getElementById("member-email").value.trim();
  const address = document.getElementById("member-address").value.trim();
  if (!name || !gender || !phone || !email || !address || age < 1) {
    showMessage("Complete all member fields with valid values.", true);
    return;
  }

  member.name = name;
  member.age = age;
  member.gender = gender;
  member.phone = phone;
  member.email = email;
  member.address = address;

  let membership = findMembership(memberId);
  if (!membership) {
    membership = {
      memberId: memberId,
      planId: plan.id,
      startDate: todayText,
      expiryDate: addDays(todayText, plan.duration)
    };
    memberships.push(membership);
  } else if (membership.planId !== plan.id) {
    membership.planId = plan.id;
    membership.startDate = todayText;
    membership.expiryDate = addDays(todayText, plan.duration);
  }

  saveData();
  renderAll();
  resetMemberForm();
  showMessage("Member details updated.");
}

function deleteMember(memberId) {
  if (!window.confirm("Delete this member? Their payment records will be kept.")) {
    return;
  }
  members = members.filter(function (member) { return member.id !== memberId; });
  memberships = memberships.filter(function (membership) { return membership.memberId !== memberId; });
  saveData();
  renderAll();
  showMessage("Member deleted.");
}

function addPlan() {
  const plan = {
    id: makeId("P", plans),
    name: document.getElementById("plan-name").value.trim(),
    duration: Number(document.getElementById("plan-duration").value),
    price: Number(document.getElementById("plan-price").value)
  };
  if (!plan.name || plan.duration < 1 || plan.price <= 0) {
    showMessage("Enter a plan name, duration and valid price.", true);
    return;
  }
  plans.push(plan);
  saveData();
  renderAll();
  resetPlanForm();
  showMessage("Plan added successfully.");
}

function updatePlan(planId) {
  const plan = plans.find(function (item) { return item.id === planId; });
  if (!plan) {
    showMessage("Plan could not be found.", true);
    return;
  }
  const name = document.getElementById("plan-name").value.trim();
  const duration = Number(document.getElementById("plan-duration").value);
  const price = Number(document.getElementById("plan-price").value);
  if (!name || duration < 1 || price <= 0) {
    showMessage("Enter a plan name, duration and valid price.", true);
    return;
  }
  plan.name = name;
  plan.duration = duration;
  plan.price = price;
  saveData();
  renderAll();
  resetPlanForm();
  showMessage("Plan details updated.");
}

function deletePlan(planId) {
  const isAssigned = memberships.some(function (membership) {
    return membership.planId === planId;
  });
  if (isAssigned) {
    showMessage("This plan is assigned to a member. Change their plan before deleting it.", true);
    return;
  }
  if (!window.confirm("Delete this plan?")) {
    return;
  }
  plans = plans.filter(function (plan) { return plan.id !== planId; });
  saveData();
  renderAll();
  showMessage("Plan deleted.");
}

function renewMembership(memberId) {
  const membership = findMembership(memberId);
  const member = members.find(function (item) { return item.id === memberId; });
  const plan = membership ? findPlan(membership.planId) : null;
  if (!member || !plan) {
    showMessage("A current plan is needed before this membership can be renewed.", true);
    return;
  }
  membership.startDate = todayText;
  membership.expiryDate = addDays(todayText, plan.duration);
  saveData();
  renderAll();
  showMessage(member.name + "'s membership renewed.");
}

function addPayment() {
  const member = members.find(function (item) {
    return item.id === document.getElementById("payment-member").value;
  });
  const plan = findPlan(document.getElementById("payment-plan").value);
  const amount = Number(document.getElementById("payment-amount").value);
  const date = document.getElementById("payment-date").value;
  const method = document.getElementById("payment-method").value;
  if (!member || !plan || amount <= 0 || !date || !method) {
    showMessage("Complete all payment fields with valid values.", true);
    return;
  }

  payments.push({
    id: makeId("PAY", payments),
    memberId: member.id,
    memberName: member.name,
    planId: plan.id,
    planName: plan.name,
    amount: amount,
    date: date,
    method: method
  });

  const membership = findMembership(member.id);
  if (membership) {
    membership.planId = plan.id;
    membership.startDate = date;
    membership.expiryDate = addDays(date, plan.duration);
  } else {
    memberships.push({
      memberId: member.id,
      planId: plan.id,
      startDate: date,
      expiryDate: addDays(date, plan.duration)
    });
  }
  saveData();
  renderAll();
  document.getElementById("payment-form").reset();
  document.getElementById("payment-date").value = todayText;
  showMessage("Payment recorded.");
}

document.querySelectorAll(".nav-button").forEach(function (button) {
  button.addEventListener("click", function () {
    openPage(button.dataset.page);
  });
});

document.getElementById("show-member-form").addEventListener("click", function () {
  if (plans.length === 0) {
    showMessage("Add a membership plan before registering a member.", true);
    return;
  }
  resetMemberForm();
  document.getElementById("member-form").hidden = false;
  document.getElementById("member-name").focus();
});

document.getElementById("cancel-member-form").addEventListener("click", resetMemberForm);
document.getElementById("cancel-plan-form").addEventListener("click", resetPlanForm);
document.getElementById("show-plan-form").addEventListener("click", function () {
  resetPlanForm();
  document.getElementById("plan-form").hidden = false;
  document.getElementById("plan-name").focus();
});

document.getElementById("member-search").addEventListener("input", renderMembers);

document.getElementById("member-form").addEventListener("submit", function (event) {
  event.preventDefault();
  const memberId = document.getElementById("member-id").value;
  if (memberId) {
    updateMember(memberId);
  } else {
    addMember();
  }
});

document.getElementById("plan-form").addEventListener("submit", function (event) {
  event.preventDefault();
  const planId = document.getElementById("plan-id").value;
  if (planId) {
    updatePlan(planId);
  } else {
    addPlan();
  }
});

document.getElementById("payment-form").addEventListener("submit", function (event) {
  event.preventDefault();
  addPayment();
});

document.getElementById("payment-member").addEventListener("change", function () {
  const membership = findMembership(this.value);
  if (membership && findPlan(membership.planId)) {
    document.getElementById("payment-plan").value = membership.planId;
    document.getElementById("payment-amount").value = findPlan(membership.planId).price;
  }
});

document.getElementById("payment-plan").addEventListener("change", function () {
  const plan = findPlan(this.value);
  if (plan) {
    document.getElementById("payment-amount").value = plan.price;
  }
});

document.getElementById("members-table").addEventListener("click", function (event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const member = members.find(function (item) { return item.id === button.dataset.id; });

  if (button.dataset.action === "edit-member" && member) {
    const membership = findMembership(member.id);
    document.getElementById("member-id").value = member.id;
    document.getElementById("member-name").value = member.name;
    document.getElementById("member-age").value = member.age;
    document.getElementById("member-gender").value = member.gender;
    document.getElementById("member-phone").value = member.phone;
    document.getElementById("member-email").value = member.email;
    document.getElementById("member-address").value = member.address;
    document.getElementById("member-plan").value = membership ? membership.planId : "";
    document.getElementById("member-form-title").textContent = "Edit Member";
    document.getElementById("save-member-button").textContent = "Update Member";
    document.getElementById("member-form").hidden = false;
    document.getElementById("member-name").focus();
  } else if (button.dataset.action === "delete-member") {
    deleteMember(button.dataset.id);
  }
});

document.getElementById("plans-table").addEventListener("click", function (event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const plan = plans.find(function (item) { return item.id === button.dataset.id; });

  if (button.dataset.action === "edit-plan" && plan) {
    document.getElementById("plan-id").value = plan.id;
    document.getElementById("plan-name").value = plan.name;
    document.getElementById("plan-duration").value = plan.duration;
    document.getElementById("plan-price").value = plan.price;
    document.getElementById("plan-form-title").textContent = "Edit Plan";
    document.getElementById("save-plan-button").textContent = "Update Plan";
    document.getElementById("plan-form").hidden = false;
    document.getElementById("plan-name").focus();
  } else if (button.dataset.action === "delete-plan") {
    deletePlan(button.dataset.id);
  }
});

document.getElementById("membership-table").addEventListener("click", function (event) {
  const button = event.target.closest("button[data-action='renew-membership']");
  if (button) renewMembership(button.dataset.id);
});

document.getElementById("today-date").textContent = new Date().toLocaleDateString("en-IN", {
  year: "numeric",
  month: "long",
  day: "numeric"
});
document.getElementById("payment-date").value = todayText;
saveData();
renderAll();