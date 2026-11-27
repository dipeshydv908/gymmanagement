const today = new Date();
const todayText = formatDate(today);
const storageKeys = {
  members:"gym_members", plans:"gym_plans", memberships:"gym_memberships",
  payments:"gym_payments", attendance:"gym_attendance", renewals:"gym_renewals", theme:"gym_theme"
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
  {id:"P001",name:"Monthly",duration:30,price:1000},
  {id:"P002",name:"Quarterly",duration:90,price:2700},
  {id:"P003",name:"Yearly",duration:365,price:9000}
]);
let memberships = getSavedData(storageKeys.memberships, []);
let payments = getSavedData(storageKeys.payments, []);
let attendance = getSavedData(storageKeys.attendance, []);
let renewals = getSavedData(storageKeys.renewals, []);
let memberSort={key:"name",direction:"asc"};
const pageSize=10;
const pagination={members:1,payments:1};
let refundPaymentId=null;
let lastSavedData=null;

// Remove records that point to deleted or corrupted data.
members = members.filter(member => member && member.id && typeof member.name === "string");
plans = plans.filter(plan => plan && plan.id && typeof plan.name === "string" && Number(plan.duration)>0);
memberships = memberships.filter(membership => membership && findMember(membership.memberId) && findPlan(membership.planId));
payments = payments.filter(payment => payment && payment.id && payment.memberId);
attendance = attendance.filter(record => record && record.memberId && record.date && record.time);
renewals = renewals.filter(record => record && record.memberId);

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth()+1).padStart(2,"0");
  const day = String(date.getDate()).padStart(2,"0");
  return `${year}-${month}-${day}`;
}

function dateValue(dateText) {
  const parts = dateText.split("-").map(Number);
  return new Date(parts[0], parts[1]-1, parts[2]);
}

function addDays(dateText, days) {
  const date = dateValue(dateText);
  date.setDate(date.getDate()+Number(days));
  return formatDate(date);
}

function daysBetween(fromText, toText) {
  return Math.ceil((dateValue(toText)-dateValue(fromText))/86400000);
}

function getPeriodStart(period) {
  const start=new Date(today.getFullYear(),today.getMonth(),today.getDate());
  if (period==="week") start.setDate(start.getDate()-6);
  else if (period==="year") start.setMonth(0,1);
  else start.setDate(1);
  return formatDate(start);
}

function makeId(prefix, items) {
  let largest = 0;
  items.forEach(item => {
    const number = Number(String(item.id).slice(prefix.length));
    if (Number.isFinite(number)) largest = Math.max(largest, number);
  });
  return prefix+String(largest+1).padStart(3,"0");
}

function money(amount) {
  return "₹"+Number(amount||0).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
}

function paymentValue(payment) {
  const amount=Number(payment.amount||0);
  return payment.type==="refund"?-amount:amount;
}

function signedMoney(amount) {
  return amount<0?"-₹"+Math.abs(amount).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2}):money(amount);
}

function isSafePhoto(photo) {
  return typeof photo==="string"&&photo.length<=700000&&
    /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(photo);
}

function copyData(value) {
  return JSON.parse(JSON.stringify(value));
}

function currentData() {
  return {members,plans,memberships,payments,attendance,renewals};
}

function restoreData(data) {
  members=data.members;plans=data.plans;memberships=data.memberships;
  payments=data.payments;attendance=data.attendance;renewals=data.renewals;
}

function saveData() {
  const keys=[storageKeys.members,storageKeys.plans,storageKeys.memberships,storageKeys.payments,storageKeys.attendance,storageKeys.renewals];
  const previous=[];
  try {
    keys.forEach(key=>previous.push(localStorage.getItem(key)));
    localStorage.setItem(storageKeys.members,JSON.stringify(members));
    localStorage.setItem(storageKeys.plans,JSON.stringify(plans));
    localStorage.setItem(storageKeys.memberships,JSON.stringify(memberships));
    localStorage.setItem(storageKeys.payments,JSON.stringify(payments));
    localStorage.setItem(storageKeys.attendance,JSON.stringify(attendance));
    localStorage.setItem(storageKeys.renewals,JSON.stringify(renewals));
    lastSavedData=copyData(currentData());
    return true;
  } catch (error) {
    keys.slice(0,previous.length).forEach((key,index)=>{
      try {
        if (previous[index]===null) localStorage.removeItem(key);
        else localStorage.setItem(key,previous[index]);
      } catch (rollbackError) {
        console.error("Could not restore saved gym data after a storage error.",rollbackError);
      }
    });
    if (lastSavedData) restoreData(copyData(lastSavedData));
    showMessage("Changes could not be saved in this browser.",true);
    return false;
  }
}

function showMessage(text,isError) {
  const message = document.getElementById("message");
  message.textContent=text;
  message.classList.toggle("error",Boolean(isError));
  clearTimeout(showMessage.timer);
  showMessage.timer=setTimeout(() => {message.textContent="";message.classList.remove("error");},3500);
}

function findPlan(id) { return plans.find(plan=>plan.id===id); }
function findMembership(memberId) { return memberships.find(item=>item.memberId===memberId); }
function findMember(id) { return members.find(item=>item.id===id); }
function isActive(membership) { return Boolean(membership&&membership.expiryDate>=todayText); }
function isExpiring(membership) {
  if (!membership) return false;
  const days=daysBetween(todayText,membership.expiryDate);
  return days>=0&&days<=7;
}

function fillSelect(select,items,firstLabel,selectedId,labelMaker) {
  select.replaceChildren();
  const first=document.createElement("option");
  first.value="";first.textContent=firstLabel;select.appendChild(first);
  items.forEach(item=>{const option=document.createElement("option");option.value=item.id;option.textContent=labelMaker(item);select.appendChild(option);});
  if (selectedId&&items.some(item=>item.id===selectedId)) select.value=selectedId;
}

function addCell(row,value,className) {
  const cell=document.createElement("td");
  if (className) cell.className=className;
  cell.textContent=value===undefined||value===null||value===""?"—":value;
  row.appendChild(cell);return cell;
}

function addEmptyRow(body,count,message) {
  const row=document.createElement("tr");const cell=document.createElement("td");
  cell.colSpan=count;cell.className="empty-row";cell.textContent=message;row.appendChild(cell);body.appendChild(row);
}

function renderPagination(containerId,key,total,onChange) {
  const container=document.getElementById(containerId);
  const pages=Math.max(1,Math.ceil(total/pageSize));
  pagination[key]=Math.min(pagination[key],pages);
  container.replaceChildren();
  const start=total?(pagination[key]-1)*pageSize+1:0;
  const end=Math.min(pagination[key]*pageSize,total);
  const label=document.createElement("span");
  label.textContent=total?start+"–"+end+" of "+total:"0 records";
  const previous=document.createElement("button");
  previous.type="button";previous.className="secondary-button";previous.textContent="Previous";
  previous.disabled=pagination[key]<=1;
  previous.addEventListener("click",()=>{pagination[key]--;onChange();});
  const next=document.createElement("button");
  next.type="button";next.className="secondary-button";next.textContent="Next";
  next.disabled=pagination[key]>=pages;
  next.addEventListener("click",()=>{pagination[key]++;onChange();});
  container.append(previous,label,next);
}

function actionButton(label,action,id,extraClass) {
  const button=document.createElement("button");
  button.type="button";button.className="small-button "+(extraClass||"");
  button.textContent=label;button.dataset.action=action;button.dataset.id=id;return button;
}

function updateSelects() {
  const memberPlan=document.getElementById("member-plan");
  fillSelect(memberPlan,plans,"Select a plan",memberPlan.value,plan=>plan.name+" - "+money(plan.price));
  const paymentPlan=document.getElementById("payment-plan");
  fillSelect(paymentPlan,plans,"Select a plan",paymentPlan.value,plan=>plan.name);
  const paymentMember=document.getElementById("payment-member");
  fillSelect(paymentMember,members,"Select a member",paymentMember.value,member=>member.name+" ("+member.id+")");
  const attendanceMember=document.getElementById("attendance-member");
  fillSelect(attendanceMember,members,"Select a member",attendanceMember.value,member=>member.name+" ("+member.id+")");
}

function getMemberStatus(member) {
  const membership=findMembership(member.id);
  if (!membership) return "none";
  return isActive(membership)?"active":"expired";
}

function renderMembers() {
  const body=document.getElementById("members-table");
  const search=document.getElementById("member-search").value.trim().toLowerCase();
  const status=document.getElementById("member-status-filter").value;
  body.replaceChildren();
  const matching=members.filter(member=>{
    const text=[member.id,member.name,member.email,member.phone].join(" ").toLowerCase();
    return text.includes(search)&&(status==="all"||getMemberStatus(member)===status);
  });
  matching.sort((a,b)=>{
    let av,bv;
    if (memberSort.key==="plan") {
      av=findPlan(findMembership(a.id)?.planId)?.name||"";
      bv=findPlan(findMembership(b.id)?.planId)?.name||"";
    } else {
      av=a[memberSort.key];bv=b[memberSort.key];
    }
    if (memberSort.key==="age") return (Number(av)-Number(bv))* (memberSort.direction==="asc"?1:-1);
    return String(av||"").localeCompare(String(bv||""),undefined,{sensitivity:"base"})*(memberSort.direction==="asc"?1:-1);
  });
  if (!matching.length) {addEmptyRow(body,10,members.length?"No matching members found.":"No members have been added.");renderPagination("members-pagination","members",0,renderMembers);return;}
  renderPagination("members-pagination","members",matching.length,renderMembers);
  matching.slice((pagination.members-1)*pageSize,pagination.members*pageSize).forEach(member=>{
    const row=document.createElement("tr");
    const photoCell=document.createElement("td");
    if (isSafePhoto(member.photo)) {const image=document.createElement("img");image.className="member-photo";image.src=member.photo;image.alt="";photoCell.appendChild(image);}
    else {const avatar=document.createElement("div");avatar.className="member-photo member-avatar";avatar.textContent=member.name.charAt(0).toUpperCase();photoCell.appendChild(avatar);}
    row.appendChild(photoCell);
    const membership=findMembership(member.id);const plan=membership?findPlan(membership.planId):null;
    addCell(row,member.id);addCell(row,member.name);addCell(row,member.age);addCell(row,member.gender);
    addCell(row,member.phone);addCell(row,member.email);addCell(row,member.address);addCell(row,plan?plan.name:"No plan");
    const actions=document.createElement("td");actions.className="actions";
    actions.appendChild(actionButton("View","view-member",member.id));
    actions.appendChild(actionButton("Edit","edit-member",member.id));
    actions.appendChild(actionButton("Delete","delete-member",member.id,"delete"));
    row.appendChild(actions);body.appendChild(row);
  });
}

function renderPlans() {
  const body=document.getElementById("plans-table");body.replaceChildren();
  if (!plans.length) addEmptyRow(body,5,"No plans have been added.");
  plans.forEach(plan=>{
    const row=document.createElement("tr");addCell(row,plan.id);addCell(row,plan.name);addCell(row,plan.duration+" days");addCell(row,money(plan.price));
    const actions=document.createElement("td");actions.className="actions";
    actions.appendChild(actionButton("Edit","edit-plan",plan.id));actions.appendChild(actionButton("Delete","delete-plan",plan.id,"delete"));
    row.appendChild(actions);body.appendChild(row);
  });
}

function renderMemberships() {
  const body=document.getElementById("membership-table");body.replaceChildren();
  if (!members.length) {addEmptyRow(body,7,"Add a member to track membership validity.");return;}
  const filter=document.getElementById("membership-status-filter")?.value||"all";
  const matching=members.filter(member=>{
    const membership=findMembership(member.id);
    if (filter==="all") return true;
    if (filter==="none") return !membership;
    if (filter==="active") return isActive(membership);
    if (filter==="expired") return Boolean(membership&&!isActive(membership)&&!isExpiring(membership));
    if (filter==="expiring") return isExpiring(membership);
    return true;
  });
  if (!matching.length) {addEmptyRow(body,7,"No memberships match this filter.");return;}
  matching.forEach(member=>{
    const membership=findMembership(member.id);const plan=membership?findPlan(membership.planId):null;
    const row=document.createElement("tr");
    addCell(row,member.name+" ("+member.id+")");addCell(row,plan?plan.name:"No plan");
    addCell(row,membership?membership.startDate:"—");addCell(row,membership?membership.expiryDate:"—");
    const statusCell=document.createElement("td"),status=document.createElement("span");
    let statusType="no-plan",statusText="No plan";
    if (membership) {
      statusType=isActive(membership)?"active":"expired";
      statusText=isActive(membership)?"Active":"Expired";
    }
    status.className="status "+statusType;status.textContent=statusText;
    statusCell.appendChild(status);row.appendChild(statusCell);
    const history=renewals.filter(item=>item.memberId===member.id);
    addCell(row,history.length?history.length+" renewal"+(history.length===1?"":"s"):"None");
    const actions=document.createElement("td");actions.appendChild(actionButton("Renew","renew-membership",member.id));row.appendChild(actions);body.appendChild(row);
  });
}

function paymentStatus(payment) {
  if (payment.type==="refund") return "refunded";
  const plan=findPlan(payment.planId);
  if (plan) {
    const paid=payments.filter(item=>item.memberId===payment.memberId&&item.planId===payment.planId)
      .reduce((sum,item)=>sum+paymentValue(item),0);
    if (paid<Number(plan.price)) return "partial";
  }
  const membership=findMembership(payment.memberId);
  if (membership&&membership.expiryDate<todayText) return "overdue";
  return "paid";
}

function renderPayments() {
  const body=document.getElementById("payments-table");body.replaceChildren();
  const search=document.getElementById("payment-search").value.trim().toLowerCase();
  const method=document.getElementById("payment-method-filter").value;
  const month=document.getElementById("payment-month-filter")?.value||"";
  const matching=payments.slice().reverse().filter(payment=>{
    const text=[payment.id,payment.memberName,payment.memberId,payment.planName].join(" ").toLowerCase();
    return text.includes(search)&&(method==="all"||payment.method===method)&&(!month||payment.date.startsWith(month));
  });
  if (!matching.length) {addEmptyRow(body,8,payments.length?"No matching payments found.":"No payments have been recorded.");renderPagination("payments-pagination","payments",0,renderPayments);return;}
  renderPagination("payments-pagination","payments",matching.length,renderPayments);
  matching.slice((pagination.payments-1)*pageSize,pagination.payments*pageSize).forEach(payment=>{
    const status=paymentStatus(payment),row=document.createElement("tr");
    addCell(row,payment.id);addCell(row,payment.memberName+" ("+payment.memberId+")");addCell(row,payment.planName);
    addCell(row,payment.type==="refund"?signedMoney(-Number(payment.amount)):money(payment.amount));addCell(row,payment.date);addCell(row,payment.method);
    const statusCell=document.createElement("td"),badge=document.createElement("span");
    badge.className="status "+status;badge.textContent=status.charAt(0).toUpperCase()+status.slice(1);statusCell.appendChild(badge);row.appendChild(statusCell);
    const actions=document.createElement("td");
    actions.appendChild(actionButton("Print","print-payment",payment.id));
    if (payment.type!=="refund") {
      actions.appendChild(actionButton("Edit","edit-payment",payment.id));
      actions.appendChild(actionButton("Refund","refund-payment",payment.id,"delete"));
    }
    row.appendChild(actions);body.appendChild(row);
  });
}

function renderAttendance() {
  const body=document.getElementById("attendance-table");body.replaceChildren();
  const search=document.getElementById("attendance-search").value.trim().toLowerCase();
  const date=document.getElementById("attendance-filter-date").value;
  const matching=attendance.slice().reverse().filter(record=>{
    const member=findMember(record.memberId);
    const text=[record.memberId,member?member.name:""].join(" ").toLowerCase();
    return text.includes(search)&&(!date||record.date===date);
  });
  if (!matching.length) {addEmptyRow(body,4,"No attendance records found.");return;}
  matching.forEach(record=>{
    const member=findMember(record.memberId);const row=document.createElement("tr");
    addCell(row,member?(member.name+" ("+member.id+")"):record.memberId);addCell(row,record.date);addCell(row,record.time);
    const status=document.createElement("td"),badge=document.createElement("span");badge.className="status active";badge.textContent="Checked in";status.appendChild(badge);row.appendChild(status);body.appendChild(row);
  });
}

function getRevenueByMonth(monthCount) {
  const values=[];
  for (let offset=monthCount-1;offset>=0;offset--) {
    const date=new Date(today.getFullYear(),today.getMonth()-offset,1);
    const key=formatDate(date).slice(0,7);
    const total=payments.filter(payment=>payment.date.startsWith(key)).reduce((sum,payment)=>sum+paymentValue(payment),0);
    values.push({label:date.toLocaleDateString("en-IN",{month:"short"}),value:total});
  }
  return values;
}

function drawBarChart(canvasId,data,color) {
  const canvas=document.getElementById(canvasId);if (!canvas) return;
  const rect=canvas.getBoundingClientRect();const width=Math.max(rect.width,300);const height=canvas.height;
  canvas.width=width*devicePixelRatio;canvas.height=height*devicePixelRatio;canvas.style.height=height+"px";
  const ctx=canvas.getContext("2d");ctx.scale(devicePixelRatio,devicePixelRatio);ctx.clearRect(0,0,width,height);
  const max=Math.max(...data.map(item=>item.value),1);const pad=30;const chartHeight=height-50;const slot=width/data.length;
  data.forEach((item,index)=>{
    const barWidth=Math.min(38,slot*.55);const barHeight=(item.value/max)*chartHeight;const x=index*slot+(slot-barWidth)/2;const y=height-35-barHeight;
    ctx.fillStyle=color;
    if (typeof ctx.roundRect==="function") {ctx.beginPath();ctx.roundRect(x,y,barWidth,Math.max(barHeight,1),4);ctx.fill();}
    else ctx.fillRect(x,y,barWidth,Math.max(barHeight,1));
    ctx.fillStyle=getComputedStyle(document.body).color;ctx.font="11px Segoe UI";ctx.textAlign="center";ctx.fillText(item.label,x+barWidth/2,height-12);
  });
}

function drawStatusChart() {
  const canvas=document.getElementById("status-chart");if (!canvas) return;
  const active=members.filter(member=>isActive(findMembership(member.id))).length;
  const expired=members.length-active;
  const width=Math.max(canvas.getBoundingClientRect().width,300),height=canvas.height;
  canvas.width=width*devicePixelRatio;canvas.height=height*devicePixelRatio;canvas.style.height=height+"px";
  const ctx=canvas.getContext("2d");ctx.scale(devicePixelRatio,devicePixelRatio);ctx.clearRect(0,0,width,height);
  const total=Math.max(active+expired,1),cx=width/2,cy=height/2,r=65;
  ctx.lineWidth=22;ctx.strokeStyle="#5bb889";ctx.beginPath();ctx.arc(cx,cy,r,-Math.PI/2,-Math.PI/2+Math.PI*2*active/total);ctx.stroke();
  ctx.strokeStyle="#df746c";ctx.beginPath();ctx.arc(cx,cy,r,-Math.PI/2+Math.PI*2*active/total,-Math.PI/2+Math.PI*2);ctx.stroke();
  ctx.fillStyle=getComputedStyle(document.body).color;ctx.textAlign="center";ctx.font="700 18px Segoe UI";ctx.fillText(members.length,cx,cy+6);
  ctx.font="12px Segoe UI";ctx.fillText("members",cx,cy+24);
  ctx.fillStyle="#5bb889";ctx.fillRect(20,height-18,10,10);ctx.fillStyle=getComputedStyle(document.body).color;ctx.fillText("Active "+active,65,height-9);
  ctx.fillStyle="#df746c";ctx.fillRect(width/2,height-18,10,10);ctx.fillStyle=getComputedStyle(document.body).color;ctx.fillText("Expired "+expired,width/2+45,height-9);
}

function drawPlanChart() {
  const canvas=document.getElementById("plan-chart");if (!canvas) return;
  const data=plans.map(plan=>({label:plan.name,value:members.filter(member=>findMembership(member.id)?.planId===plan.id).length}));
  drawBarChart("plan-chart",data,"#7d91c9");
}

function updateDashboard() {
  function setText(id,text) {
    const element=document.getElementById(id);
    if (element) element.textContent=text;
  }
  const active=members.filter(member=>isActive(findMembership(member.id))).length;
  const expiring=members.filter(member=>isExpiring(findMembership(member.id))).length;
  const revenue=payments.reduce((sum,payment)=>sum+paymentValue(payment),0);
  setText("dashboard-members",members.length);
  setText("dashboard-active",active);
  setText("dashboard-expiring",expiring);
  setText("dashboard-payments",money(revenue));
  setText("member-growth",members.length?""+members.length+" registered":"No growth data");
  setText("active-percent",(members.length?Math.round(active/members.length*100):0)+"% of members");
  const period=document.getElementById("insights-period")?.value||"month";
  const periodStart=getPeriodStart(period);
  const periodRevenue=payments.filter(payment=>payment.date>=periodStart&&payment.date<=todayText)
    .reduce((sum,payment)=>sum+paymentValue(payment),0);
  const periodLabel=period==="week"?"last 7 days":period==="year"?"this year":"this month";
  setText("revenue-period-label","Revenue "+periodLabel);
  setText("this-month-revenue","All time: "+money(revenue));
  setText("dashboard-payments",money(periodRevenue));
  const periodAttendance=attendance.filter(record=>record.date>=periodStart&&record.date<=todayText);
  const visitors=new Set(periodAttendance.map(record=>record.memberId));
  const visitCounts={};
  periodAttendance.forEach(record=>{visitCounts[record.memberId]=(visitCounts[record.memberId]||0)+1;});
  const frequentId=Object.keys(visitCounts).sort((a,b)=>visitCounts[b]-visitCounts[a])[0];
  setText("period-visits",periodAttendance.length);
  setText("period-visitors",visitors.size);
  const frequentMember=frequentId?findMember(frequentId):null;
  setText("frequent-visitor",frequentMember?frequentMember.name+" ("+visitCounts[frequentId]+")":"—");
  const expiredMembers=members.filter(member=>{
    const membership=findMembership(member.id);
    return Boolean(membership&&!isActive(membership));
  }).length;
  setText("report-members",members.length);
  setText("report-active",active);
  setText("report-expired",expiredMembers);
  setText("report-payments",money(revenue));
  const alerts=document.getElementById("expiry-alerts");
  if (!alerts) return;
  alerts.replaceChildren();
  const expiringMembers=members.filter(member=>isExpiring(findMembership(member.id))).sort((a,b)=>findMembership(a.id).expiryDate.localeCompare(findMembership(b.id).expiryDate));
  if (!expiringMembers.length) {const empty=document.createElement("div");empty.className="expiry-row";empty.textContent="No memberships expire in the next 7 days.";alerts.appendChild(empty);}
  expiringMembers.forEach(member=>{
    const membership=findMembership(member.id);const row=document.createElement("div");row.className="expiry-row";
    const name=document.createElement("strong");name.textContent=member.name;
    const expiry=document.createElement("span");expiry.textContent=membership.expiryDate+" ("+daysBetween(todayText,membership.expiryDate)+" days)";
    row.append(name,expiry);alerts.appendChild(row);
  });
  drawBarChart("revenue-chart",getRevenueByMonth(6),"#5f91ac");
  drawStatusChart();
  drawBarChart("report-revenue-chart",getRevenueByMonth(6),"#5f91ac");
  drawPlanChart();
}

function renderAll() {
  updateSelects();renderMembers();renderPlans();renderMemberships();renderPayments();renderAttendance();updateDashboard();
}

function openPage(pageName) {
  document.querySelectorAll(".page-section").forEach(section=>{
    section.classList.toggle("current-page",section.id===pageName);
    section.hidden=section.id!==pageName;
  });
  document.querySelectorAll(".nav-button").forEach(button=>button.classList.toggle("active",button.dataset.page===pageName));
  const button=document.querySelector('.nav-button[data-page="'+pageName+'"]');
  document.getElementById("page-title").textContent=button?button.textContent:"Gym";
  document.getElementById("message").textContent="";
  setTimeout(updateDashboard,50);
}

function resetMemberForm() {
  document.getElementById("member-form").reset();
  document.getElementById("member-id").value="";
  document.getElementById("member-form-title").textContent="Add Member";
  document.getElementById("save-member-button").textContent="Save Member";
  document.getElementById("member-join-date").value=todayText;
  document.getElementById("member-form").hidden=true;
}

function resetPlanForm() {
  document.getElementById("plan-form").reset();document.getElementById("plan-id").value="";
  document.getElementById("plan-form-title").textContent="Add Plan";
  document.getElementById("save-plan-button").textContent="Save Plan";
  document.getElementById("plan-form").hidden=true;
}

function readPhoto(file) {
  return new Promise(resolve=>{
    if (!file) {resolve("");return;}
    if (!["image/png","image/jpeg","image/webp","image/gif"].includes(file.type)) {showMessage("Choose a PNG, JPEG, WebP or GIF image.",true);resolve(null);return;}
    if (file.size>500000) {showMessage("Photo must be smaller than 500 KB.",true);resolve(null);return;}
    const reader=new FileReader();
    reader.onload=()=>resolve(isSafePhoto(reader.result)?reader.result:null);
    reader.onerror=()=>{showMessage("The selected photo could not be read.",true);resolve(null);};
    reader.readAsDataURL(file);
  });
}

async function saveMember(event) {
  event.preventDefault();
  if (!plans.length) {showMessage("Add a membership plan before registering a member.",true);return;}
  const id=document.getElementById("member-id").value;
  const plan=findPlan(document.getElementById("member-plan").value);
  if (!plan) {showMessage("Choose a valid membership plan.",true);return;}
  const photoFile=document.getElementById("member-photo").files[0];
  const existing=id?findMember(id):null;
  const photo=photoFile?await readPhoto(photoFile):(existing?existing.photo:"");
  if (photo===null) return;
  const member={
    id:id||makeId("M",members),
    name:document.getElementById("member-name").value.trim(),
    age:Number(document.getElementById("member-age").value),
    gender:document.getElementById("member-gender").value,
    phone:document.getElementById("member-phone").value.trim(),
    email:document.getElementById("member-email").value.trim(),
    joinDate:document.getElementById("member-join-date").value,
    address:document.getElementById("member-address").value.trim(),
    photo
  };
  if (!member.name||member.age<1||!member.gender||!member.phone||!member.email||!member.address||!member.joinDate) {
    showMessage("Complete all member fields with valid values.",true);return;
  }
  const duplicate=members.find(item=>item.id!==member.id&&(
    String(item.phone||"").replace(/\D/g,"")===member.phone||
    String(item.email||"").trim().toLowerCase()===member.email.toLowerCase()
  ));
  if (duplicate) {
    const samePhone=String(duplicate.phone||"").replace(/\D/g,"")===member.phone;
    showMessage("Phone number or email already belongs to "+duplicate.name+(samePhone?" (phone number).":" (email address)."),true);
    return;
  }
  if (existing) Object.assign(existing,member);
  else members.push(member);
  let membership=findMembership(member.id);
  if (!membership) {
    memberships.push({memberId:member.id,planId:plan.id,startDate:member.joinDate,expiryDate:addDays(member.joinDate,plan.duration)});
  } else if (membership.planId!==plan.id) {
    membership.planId=plan.id;membership.startDate=todayText;membership.expiryDate=addDays(todayText,plan.duration);
  }
  if (!saveData()) {renderAll();return;}
  renderAll();resetMemberForm();showMessage(existing?"Member details updated.":"Member added successfully.");
}

function savePlan(event) {
  event.preventDefault();
  const id=document.getElementById("plan-id").value;
  const existing=id?findPlan(id):null;
  const plan={id:id||makeId("P",plans),name:document.getElementById("plan-name").value.trim(),duration:Number(document.getElementById("plan-duration").value),price:Number(document.getElementById("plan-price").value)};
  if (!plan.name||plan.duration<1||plan.price<=0) {showMessage("Enter a plan name, duration and valid price.",true);return;}
  if (existing) Object.assign(existing,plan);else plans.push(plan);
  if (!saveData()) {renderAll();return;}
  renderAll();resetPlanForm();showMessage(existing?"Plan details updated.":"Plan added successfully.");
}

function confirmAction(title,message,onConfirm) {
  document.getElementById("confirm-title").textContent=title;
  document.getElementById("confirm-message").textContent=message;
  const modal=document.getElementById("confirm-modal");modal.hidden=false;
  document.getElementById("confirm-ok").onclick=()=>{modal.hidden=true;onConfirm();};
}

function deleteMember(id) {
  const member=findMember(id);
  confirmAction("Delete member","Delete "+(member?member.name:"this member")+"? Payment records will be kept.",()=>{
    members=members.filter(item=>item.id!==id);memberships=memberships.filter(item=>item.memberId!==id);attendance=attendance.filter(item=>item.memberId!==id);
    if (!saveData()) {renderAll();return;}
    renderAll();showMessage("Member deleted.");
  });
}

function addProfileList(container,title,items,formatter) {
  const section=document.createElement("section");section.className="profile-section";
  const heading=document.createElement("h4");heading.textContent=title;section.appendChild(heading);
  const list=document.createElement("div");list.className="profile-list";
  if (!items.length) {
    const empty=document.createElement("span");empty.textContent="No records yet.";list.appendChild(empty);
  } else {
    items.forEach(item=>{const line=document.createElement("div");line.textContent=formatter(item);list.appendChild(line);});
  }
  section.appendChild(list);container.appendChild(section);
}

function openMemberProfile(memberId) {
  const member=findMember(memberId);if (!member) return;
  const content=document.getElementById("profile-content");content.replaceChildren();
  const summary=document.createElement("div");summary.className="profile-summary";
  const membership=findMembership(memberId),plan=membership?findPlan(membership.planId):null;
  const status=membership?(isActive(membership)?"Active":"Expired"):"No plan";
  const values=[
    ["Member ID",member.id],["Age / Gender",member.age+" / "+member.gender],
    ["Phone",member.phone],["Email",member.email],["Join date",member.joinDate||"—"],
    ["Address",member.address],["Membership",plan?plan.name+" · "+status:status],
    ["Expires",membership?membership.expiryDate:"—"]
  ];
  values.forEach(pair=>{
    const item=document.createElement("div");item.className="profile-item";
    const label=document.createElement("span");label.textContent=pair[0];
    const value=document.createElement("strong");value.textContent=pair[1];
    item.append(label,value);summary.appendChild(item);
  });
  content.appendChild(summary);
  const memberPayments=payments.filter(payment=>payment.memberId===memberId).slice().reverse();
  addProfileList(content,"Payments",memberPayments.slice(0,10),payment=>
    payment.date+" · "+(payment.type==="refund"?"Refund ":"Payment ")+
    signedMoney(paymentValue(payment))+" · "+payment.method
  );
  const memberAttendance=attendance.filter(record=>record.memberId===memberId).slice().reverse();
  addProfileList(content,"Recent attendance",memberAttendance.slice(0,10),record=>record.date+" · "+record.time);
  const memberRenewals=renewals.filter(record=>record.memberId===memberId).slice().reverse();
  addProfileList(content,"Renewals",memberRenewals.slice(0,10),record=>record.date+" · expiry "+(record.newExpiry||"—"));
  document.getElementById("profile-title").textContent=member.name+" · Profile";
  document.getElementById("member-profile-modal").hidden=false;
}

function deletePlan(id) {
  if (memberships.some(item=>item.planId===id)) {showMessage("This plan is assigned to a member. Change their plan before deleting it.",true);return;}
  const plan=findPlan(id);
  confirmAction("Delete plan","Delete "+(plan?plan.name:"this plan")+"?",()=>{
    plans=plans.filter(item=>item.id!==id);
    if (!saveData()) {renderAll();return;}
    renderAll();showMessage("Plan deleted.");
  });
}

function renewMembership(memberId) {
  const membership=findMembership(memberId),member=findMember(memberId),plan=membership?findPlan(membership.planId):null;
  if (!member||!plan) {showMessage("A current plan is needed before this membership can be renewed.",true);return;}
  if (renewals.some(record=>record.memberId===memberId&&record.date===todayText)) {
    showMessage(member.name+" was already renewed today.",true);return;
  }
  const base=isActive(membership)&&membership.expiryDate>=todayText?membership.expiryDate:todayText;
  const previousExpiry=membership.expiryDate;
  membership.startDate=base;membership.expiryDate=addDays(base,plan.duration);
  renewals.push({id:"RN"+String(renewals.length+1).padStart(4,"0"),memberId,date:todayText,previousExpiry,newExpiry:membership.expiryDate,planId:plan.id});
  if (!saveData()) {renderAll();return;}
  renderAll();showMessage(member.name+"'s membership renewed.");
}

function addPayment(event) {
  event.preventDefault();
  const member=findMember(document.getElementById("payment-member").value);
  const plan=findPlan(document.getElementById("payment-plan").value);
  const amount=Number(document.getElementById("payment-amount").value);
  const date=document.getElementById("payment-date").value,method=document.getElementById("payment-method").value;
  if (!member||!plan||amount<=0||!date||!method) {showMessage("Complete all payment fields with valid values.",true);return;}
  const editId=document.getElementById("payment-edit-id").value;
  if (editId) {
    const payment=payments.find(item=>item.id===editId);
    if (!payment||payment.type==="refund") {showMessage("Payment could not be found.",true);resetPaymentEdit();return;}
    const refunded=payments.filter(item=>item.type==="refund"&&item.originalId===payment.id)
      .reduce((sum,item)=>sum+Number(item.amount),0);
    if (amount<refunded) {showMessage("Amount cannot be lower than the "+money(refunded)+" already refunded.",true);return;}
    payment.amount=amount;payment.date=date;payment.method=method;
    if (!saveData()) {renderAll();return;}
    renderAll();resetPaymentEdit();showMessage("Payment updated.");
    return;
  }
  payments.push({id:makeId("PAY",payments),memberId:member.id,memberName:member.name,planId:plan.id,planName:plan.name,amount,date,method,status:"paid"});
  let membership=findMembership(member.id);
  if (membership) {membership.planId=plan.id;membership.startDate=date;membership.expiryDate=addDays(date,plan.duration);}
  else memberships.push({memberId:member.id,planId:plan.id,startDate:date,expiryDate:addDays(date,plan.duration)});
  if (!saveData()) {renderAll();return;}
  renderAll();resetPaymentEdit();showMessage("Payment recorded.");
}

function resetPaymentEdit() {
  const form=document.getElementById("payment-form");
  form.reset();
  document.getElementById("payment-edit-id").value="";
  document.getElementById("payment-form-title").textContent="Record Payment";
  document.getElementById("save-payment-button").textContent="Save Payment";
  document.getElementById("cancel-payment-edit").hidden=true;
  document.getElementById("payment-member").disabled=false;
  document.getElementById("payment-plan").disabled=false;
  document.getElementById("payment-date").value=todayText;
}

function editPayment(paymentId) {
  const payment=payments.find(item=>item.id===paymentId);
  if (!payment||payment.type==="refund") return;
  document.getElementById("payment-edit-id").value=payment.id;
  document.getElementById("payment-member").value=payment.memberId;
  document.getElementById("payment-plan").value=payment.planId;
  document.getElementById("payment-member").disabled=true;
  document.getElementById("payment-plan").disabled=true;
  document.getElementById("payment-amount").value=payment.amount;
  document.getElementById("payment-date").value=payment.date;
  document.getElementById("payment-method").value=payment.method;
  document.getElementById("payment-form-title").textContent="Edit Payment";
  document.getElementById("save-payment-button").textContent="Update Payment";
  document.getElementById("cancel-payment-edit").hidden=false;
  document.getElementById("payment-form").scrollIntoView({behavior:"smooth",block:"start"});
}

function openRefund(paymentId) {
  const payment=payments.find(item=>item.id===paymentId);
  if (!payment||payment.type==="refund") return;
  const refunded=payments.filter(item=>item.type==="refund"&&item.originalId===paymentId)
    .reduce((sum,item)=>sum+Number(item.amount),0);
  const remaining=Number(payment.amount)-refunded;
  if (remaining<=0) {showMessage("This payment has already been fully refunded.",true);return;}
  refundPaymentId=paymentId;
  document.getElementById("refund-description").textContent=
    "Original payment "+payment.id+"; remaining refundable amount "+money(remaining)+".";
  const input=document.getElementById("refund-amount");
  input.max=remaining;input.value=remaining.toFixed(2);
  document.getElementById("refund-modal").hidden=false;
  input.focus();
}

function recordRefund() {
  const payment=payments.find(item=>item.id===refundPaymentId);
  const amount=Number(document.getElementById("refund-amount").value);
  if (!payment) {showMessage("Original payment could not be found.",true);return;}
  const refunded=payments.filter(item=>item.type==="refund"&&item.originalId===payment.id)
    .reduce((sum,item)=>sum+Number(item.amount),0);
  const remaining=Number(payment.amount)-refunded;
  if (!Number.isFinite(amount)||amount<=0||amount>remaining) {
    showMessage("Enter a refund amount up to "+money(remaining)+".",true);return;
  }
  const member=findMember(payment.memberId);
  payments.push({
    id:makeId("PAY",payments),type:"refund",originalId:payment.id,
    memberId:payment.memberId,memberName:member?member.name:payment.memberName,
    planId:payment.planId,planName:payment.planName,amount,date:todayText,
    method:payment.method
  });
  if (!saveData()) {
    renderAll();document.getElementById("refund-modal").hidden=true;refundPaymentId=null;return;
  }
  renderAll();
  document.getElementById("refund-modal").hidden=true;
  refundPaymentId=null;
  showMessage("Refund recorded.");
}

function addAttendance(event) {
  event.preventDefault();
  const memberId=document.getElementById("attendance-member").value,date=document.getElementById("attendance-date").value,time=document.getElementById("attendance-time").value;
  if (!findMember(memberId)||!date||!time) {showMessage("Select a member and complete the date and time.",true);return;}
  if (attendance.some(item=>item.memberId===memberId&&item.date===date&&item.time===time)) {showMessage("This attendance entry already exists.",true);return;}
  attendance.push({memberId,date,time});
  if (!saveData()) {renderAttendance();return;}
  renderAttendance();document.getElementById("attendance-form").hidden=true;showMessage("Attendance recorded.");
}

function printPayment(paymentId) {
  const payment=payments.find(item=>item.id===paymentId);if (!payment) return;
  const win=window.open("","_blank","width=700,height=700");
  if (!win) {showMessage("Allow pop-ups to print a payment receipt.",true);return;}
  const escape=value=>String(value||"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  win.document.write("<html><head><title>Payment Receipt</title><style>body{font-family:Arial;padding:40px}.box{border:1px solid #bbb;padding:24px}.row{display:flex;justify-content:space-between;border-bottom:1px solid #eee;padding:10px}</style></head><body><div class='box'><h1>Gym "+(payment.type==="refund"?"Refund":"Payment")+" Receipt</h1><div class='row'><b>Receipt</b><span>"+escape(payment.id)+"</span></div><div class='row'><b>Member</b><span>"+escape(payment.memberName)+" ("+escape(payment.memberId)+")</span></div><div class='row'><b>Plan</b><span>"+escape(payment.planName)+"</span></div><div class='row'><b>Amount</b><span>"+(payment.type==="refund"?signedMoney(-Number(payment.amount)):money(payment.amount))+"</span></div><div class='row'><b>Date</b><span>"+escape(payment.date)+"</span></div><div class='row'><b>Method</b><span>"+escape(payment.method)+"</span></div></div></body></html>");
  win.document.close();win.focus();win.print();
}

function csvCell(value) {
  const text=String(value??"");
  const safe=/^[\s]*[=+\-@]/.test(text)?"'"+text:text;
  return '"'+safe.replace(/"/g,'""')+'"';
}

function exportCsv(filename,headers,rows) {
  const csv=[headers.map(csvCell).join(","),...rows.map(row=>row.map(csvCell).join(","))].join("\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
  const link=document.createElement("a");link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function exportBackup() {
  const backup={version:2,exportedAt:new Date().toISOString(),members,plans,memberships,payments,attendance,renewals};
  const url=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:"application/json"}));
  const link=document.createElement("a");link.href=url;link.download="gym-management-backup-"+todayText+".json";
  document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  try {
    localStorage.setItem("gym_backup_last_export",todayText);
    updateBackupReminder();
    showMessage("Backup exported.");
  } catch (error) {
    showMessage("Backup downloaded, but the reminder date could not be saved.",true);
  }
}

function validateBackup(backup) {
  const validDate=value=>typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&formatDate(dateValue(value))===value;
  const arrays=["members","plans","memberships","payments","attendance","renewals"];
  if (!backup||!Array.isArray(backup.members)||!Array.isArray(backup.plans)||!Array.isArray(backup.memberships)) return false;
  if (arrays.some(key=>backup[key]!==undefined&&!Array.isArray(backup[key]))) return false;
  const memberIds=new Set(),planIds=new Set(),paymentIds=new Set();
  for (const member of backup.members) {
    if (!member||typeof member.id!=="string"||!member.id||typeof member.name!=="string"||!member.name.trim()) return false;
    if (member.photo!==undefined&&member.photo!==""&&!isSafePhoto(member.photo)) return false;
    if (memberIds.has(member.id)) return false;
    memberIds.add(member.id);
  }
  for (const plan of backup.plans) {
    if (!plan||typeof plan.id!=="string"||!plan.id||typeof plan.name!=="string"||
        !Number.isFinite(Number(plan.duration))||Number(plan.duration)<1||
        !Number.isFinite(Number(plan.price))||Number(plan.price)<=0) return false;
    if (planIds.has(plan.id)) return false;
    planIds.add(plan.id);
  }
  const membershipMembers=new Set();
  for (const membership of backup.memberships) {
    if (!membership||!memberIds.has(membership.memberId)||!planIds.has(membership.planId)||
        !validDate(membership.startDate)||!validDate(membership.expiryDate)||membership.expiryDate<membership.startDate||
        membershipMembers.has(membership.memberId)) return false;
    membershipMembers.add(membership.memberId);
  }
  const importedPayments=backup.payments||[];
  const paymentById=new Map(importedPayments.map(payment=>[payment&&payment.id,payment]));
  for (const payment of importedPayments) {
    if (!payment||typeof payment.id!=="string"||!payment.id||typeof payment.memberId!=="string"||
        !Number.isFinite(Number(payment.amount))||Number(payment.amount)<=0||
        !validDate(payment.date)||typeof payment.method!=="string"||
        (payment.type!==undefined&&payment.type!=="refund")) return false;
    if (paymentIds.has(payment.id)) return false;
    paymentIds.add(payment.id);
  }
  for (const payment of importedPayments) {
    if (payment.type==="refund") {
      const original=paymentById.get(payment.originalId);
      if (!original||original.type==="refund"||payment.memberId!==original.memberId||
          payment.planId!==original.planId||payment.date<original.date) return false;
      const refunded=importedPayments.filter(item=>item.type==="refund"&&item.originalId===original.id)
        .reduce((sum,item)=>sum+Number(item.amount),0);
      if (refunded>Number(original.amount)) return false;
    }
  }
  for (const record of backup.attendance||[]) {
    if (!record||!memberIds.has(record.memberId)||!validDate(record.date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(record.time)) return false;
  }
  for (const record of backup.renewals||[]) {
    if (!record||!memberIds.has(record.memberId)||!validDate(record.date)) return false;
  }
  const phones=new Set(),emails=new Set();
  for (const member of backup.members) {
    const phone=String(member.phone||"").replace(/\D/g,"");
    const email=String(member.email||"").trim().toLowerCase();
    if (phone&&phones.has(phone)||email&&emails.has(email)) return false;
    if (phone) phones.add(phone);
    if (email) emails.add(email);
  }
  return true;
}

async function importBackup(file) {
  if (!file) return;
  try {
    if (file.size>10000000) throw new Error("Backup exceeds 10 MB");
    const backup=JSON.parse(await file.text());
    if (!validateBackup(backup)) throw new Error("Invalid backup records");
    confirmAction("Replace saved data","This replaces all current records and cannot be undone. Export a backup first if you need to keep them.",()=>{
      members=backup.members;plans=backup.plans;memberships=backup.memberships;
      payments=Array.isArray(backup.payments)?backup.payments:[];
      attendance=Array.isArray(backup.attendance)?backup.attendance:[];
      renewals=Array.isArray(backup.renewals)?backup.renewals:[];
      if (!saveData()) {renderAll();return;}
      renderAll();showMessage("Backup imported successfully.");
    });
  } catch (error) {
    showMessage("This file is not a valid gym backup.",true);
  } finally {
    document.getElementById("import-backup").value="";
  }
}

function updateBackupReminder() {
  const label=document.getElementById("backup-reminder");
  if (!label) return false;
  const last=localStorage.getItem("gym_backup_last_export");
  if (!last) {
    label.textContent="No backup exported yet. Export one now to protect your records.";
    label.classList.add("backup-overdue");
    return true;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(last)||formatDate(dateValue(last))!==last) {
    label.textContent="Backup reminder date is invalid. Export a fresh backup.";
    label.classList.add("backup-overdue");
    return true;
  }
  const age=daysBetween(last,todayText);
  const overdue=age>=7;
  label.textContent=overdue
    ?"Last backup was "+age+" days ago. Export a fresh backup."
    :"Last backup exported "+last+". Next reminder in "+Math.max(0,7-age)+" days.";
  label.classList.toggle("backup-overdue",overdue);
  return overdue;
}

document.querySelectorAll(".nav-button").forEach(button=>button.addEventListener("click",()=>openPage(button.dataset.page)));
document.querySelectorAll("[data-open-page]").forEach(button=>button.addEventListener("click",()=>{
  openPage(button.dataset.openPage);
  if (button.dataset.openPage==="members") {resetMemberForm();document.getElementById("member-form").hidden=false;}
}));

document.getElementById("theme-toggle").addEventListener("click",()=>{
  document.body.classList.toggle("dark");
  localStorage.setItem(storageKeys.theme,document.body.classList.contains("dark")?"dark":"light");
  setTimeout(updateDashboard,20);
});
if (localStorage.getItem(storageKeys.theme)==="dark") document.body.classList.add("dark");

document.getElementById("show-member-form").addEventListener("click",()=>{
  if (!plans.length) {showMessage("Add a membership plan before registering a member.",true);return;}
  resetMemberForm();document.getElementById("member-form").hidden=false;document.getElementById("member-name").focus();
});
document.getElementById("cancel-member-form").addEventListener("click",resetMemberForm);
document.getElementById("member-form").addEventListener("submit",saveMember);
document.getElementById("member-phone").addEventListener("input",function(){
  this.value=this.value.replace(/\D/g,"");
});
document.getElementById("member-status-filter").addEventListener("change",()=>{pagination.members=1;renderMembers();});
document.getElementById("member-search").addEventListener("input",()=>{pagination.members=1;renderMembers();});
document.querySelectorAll("#members th[data-sort]").forEach(header=>{
  header.style.cursor="pointer";
  header.title="Sort column";
  header.addEventListener("click",()=>{
    const key=header.dataset.sort;
    memberSort.direction=memberSort.key===key&&(memberSort.direction==="asc")?"desc":"asc";
    memberSort.key=key;
    renderMembers();
  });
});

document.getElementById("show-plan-form").addEventListener("click",()=>{
  resetPlanForm();document.getElementById("plan-form").hidden=false;document.getElementById("plan-name").focus();
});
document.getElementById("cancel-plan-form").addEventListener("click",resetPlanForm);
document.getElementById("plan-form").addEventListener("submit",savePlan);

document.getElementById("payment-form").addEventListener("submit",addPayment);
document.getElementById("payment-member").addEventListener("change",function(){
  const membership=findMembership(this.value);
  if (membership&&findPlan(membership.planId)) {
    document.getElementById("payment-plan").value=membership.planId;
    document.getElementById("payment-amount").value=findPlan(membership.planId).price;
  }
});
document.getElementById("payment-plan").addEventListener("change",function(){
  const plan=findPlan(this.value);if (plan) document.getElementById("payment-amount").value=plan.price;
});
document.getElementById("payment-search").addEventListener("input",()=>{pagination.payments=1;renderPayments();});
document.getElementById("payment-method-filter").addEventListener("change",()=>{pagination.payments=1;renderPayments();});
document.getElementById("payment-month-filter").addEventListener("change",()=>{pagination.payments=1;renderPayments();});
document.getElementById("membership-status-filter").addEventListener("change",renderMemberships);
document.getElementById("insights-period").addEventListener("change",updateDashboard);
document.getElementById("cancel-payment-edit").addEventListener("click",resetPaymentEdit);

document.getElementById("check-in-button").addEventListener("click",()=>{
  if (!members.length) {showMessage("Add a member before recording attendance.",true);return;}
  document.getElementById("attendance-form").hidden=false;
  document.getElementById("attendance-date").value=todayText;
  const now=new Date();document.getElementById("attendance-time").value=String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0");
});
document.getElementById("cancel-attendance").addEventListener("click",()=>document.getElementById("attendance-form").hidden=true);
document.getElementById("attendance-form").addEventListener("submit",addAttendance);
document.getElementById("attendance-search").addEventListener("input",renderAttendance);
document.getElementById("attendance-filter-date").addEventListener("change",renderAttendance);

document.getElementById("members-table").addEventListener("click",event=>{
  const button=event.target.closest("button[data-action]");if (!button) return;
  if (button.dataset.action==="view-member") openMemberProfile(button.dataset.id);
  else if (button.dataset.action==="edit-member") {
    const member=findMember(button.dataset.id),membership=findMembership(button.dataset.id);if (!member) return;
    document.getElementById("member-id").value=member.id;document.getElementById("member-name").value=member.name;
    document.getElementById("member-age").value=member.age;document.getElementById("member-gender").value=member.gender;
    document.getElementById("member-phone").value=String(member.phone||"").replace(/\D/g,"");document.getElementById("member-email").value=member.email;
    document.getElementById("member-join-date").value=member.joinDate||todayText;document.getElementById("member-address").value=member.address;
    document.getElementById("member-plan").value=membership?membership.planId:"";
    document.getElementById("member-form-title").textContent="Edit Member";document.getElementById("save-member-button").textContent="Update Member";
    document.getElementById("member-form").hidden=false;document.getElementById("member-name").focus();
  } else if (button.dataset.action==="delete-member") deleteMember(button.dataset.id);
});

document.getElementById("plans-table").addEventListener("click",event=>{
  const button=event.target.closest("button[data-action]");if (!button) return;
  if (button.dataset.action==="edit-plan") {
    const plan=findPlan(button.dataset.id);if (!plan) return;
    document.getElementById("plan-id").value=plan.id;document.getElementById("plan-name").value=plan.name;
    document.getElementById("plan-duration").value=plan.duration;document.getElementById("plan-price").value=plan.price;
    document.getElementById("plan-form-title").textContent="Edit Plan";document.getElementById("save-plan-button").textContent="Update Plan";
    document.getElementById("plan-form").hidden=false;document.getElementById("plan-name").focus();
  } else if (button.dataset.action==="delete-plan") deletePlan(button.dataset.id);
});

document.getElementById("membership-table").addEventListener("click",event=>{
  const button=event.target.closest("button[data-action='renew-membership']");if (button) renewMembership(button.dataset.id);
});
document.getElementById("payments-table").addEventListener("click",event=>{
  const button=event.target.closest("button[data-action]");if (!button) return;
  if (button.dataset.action==="print-payment") printPayment(button.dataset.id);
  else if (button.dataset.action==="edit-payment") editPayment(button.dataset.id);
  else if (button.dataset.action==="refund-payment") openRefund(button.dataset.id);
});

document.getElementById("confirm-cancel").addEventListener("click",()=>document.getElementById("confirm-modal").hidden=true);
document.getElementById("confirm-modal").addEventListener("click",event=>{if (event.target.id==="confirm-modal") event.target.hidden=true;});
document.getElementById("close-profile").addEventListener("click",()=>document.getElementById("member-profile-modal").hidden=true);
document.getElementById("member-profile-modal").addEventListener("click",event=>{if (event.target.id==="member-profile-modal") event.target.hidden=true;});
document.getElementById("cancel-refund").addEventListener("click",()=>{document.getElementById("refund-modal").hidden=true;refundPaymentId=null;});
document.getElementById("confirm-refund").addEventListener("click",recordRefund);
document.getElementById("refund-modal").addEventListener("click",event=>{if(event.target.id==="refund-modal"){event.target.hidden=true;refundPaymentId=null;}});

document.getElementById("export-members").addEventListener("click",()=>{
  exportCsv("members.csv",["Member ID","Name","Age","Gender","Phone","Email","Address","Plan"],
    members.map(member=>{const membership=findMembership(member.id),plan=membership?findPlan(membership.planId):null;return [member.id,member.name,member.age,member.gender,member.phone,member.email,member.address,plan?plan.name:"No plan"];}));
});
document.getElementById("export-payments").addEventListener("click",()=>{
  exportCsv("payments.csv",["Payment ID","Member","Plan","Amount","Date","Method","Status"],payments.map(payment=>[payment.id,payment.memberName,payment.planName,paymentValue(payment),payment.date,payment.method,paymentStatus(payment)]));
});
document.getElementById("export-attendance").addEventListener("click",()=>{
  exportCsv("attendance.csv",["Member","Member ID","Date","Time"],attendance.map(record=>{const member=findMember(record.memberId);return [member?member.name:"",record.memberId,record.date,record.time];}));
});
document.getElementById("export-backup").addEventListener("click",exportBackup);
document.getElementById("backup-now").addEventListener("click",exportBackup);
document.getElementById("import-backup-button").addEventListener("click",()=>document.getElementById("import-backup").click());
document.getElementById("import-backup").addEventListener("change",event=>importBackup(event.target.files[0]));
document.getElementById("print-report").addEventListener("click",()=>window.print());

document.getElementById("today-date").textContent=today.toLocaleDateString("en-IN",{year:"numeric",month:"long",day:"numeric"});
document.getElementById("payment-date").value=todayText;
document.getElementById("attendance-date").value=todayText;
document.getElementById("member-join-date").value=todayText;
lastSavedData=copyData(currentData());
saveData();renderAll();
if (updateBackupReminder()) {
  const lastReminder=localStorage.getItem("gym_backup_last_reminder");
  if (!lastReminder||! /^\d{4}-\d{2}-\d{2}$/.test(lastReminder)||daysBetween(lastReminder,todayText)>=7) {
    showMessage("Backup reminder: export a backup to protect your gym records.");
    localStorage.setItem("gym_backup_last_reminder",todayText);
  }
}
