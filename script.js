const ADMIN_EMAIL = "admin@chargespot.com";
const ADMIN_PASSWORD = "Admin123";

let stations = JSON.parse(localStorage.getItem("cs_stations") || "[]");
let outlets = JSON.parse(localStorage.getItem("cs_outlets") || "[]");
let drivers = JSON.parse(localStorage.getItem("cs_drivers") || "[]");
let reservations = JSON.parse(localStorage.getItem("cs_reservations") || "[]");
let history = JSON.parse(localStorage.getItem("cs_history") || "[]");
let currentUser = null;
let currentRole = "";
let editingStationId = null;
let editingOutletId = null;

function saveData() {
    localStorage.setItem("cs_stations", JSON.stringify(stations));
    localStorage.setItem("cs_outlets", JSON.stringify(outlets));
    localStorage.setItem("cs_drivers", JSON.stringify(drivers));
    localStorage.setItem("cs_reservations", JSON.stringify(reservations));
    localStorage.setItem("cs_history", JSON.stringify(history));
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

function showSignup() {
    document.getElementById("loginForm").classList.add("hidden");
    document.getElementById("signupForm").classList.remove("hidden");
}

function showLogin() {
    document.getElementById("signupForm").classList.add("hidden");
    document.getElementById("loginForm").classList.remove("hidden");
}

function registerDriver() {
    const name = document.getElementById("signupName").value.trim();
    const email = document.getElementById("signupEmail").value.trim().toLowerCase();
    const password = document.getElementById("signupPassword").value;
    if (!name || !email || !password) return alert("Please complete all fields.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return alert("Enter a valid email address.");
    if (password.length < 6) return alert("Password must be at least 6 characters.");
    if (email === ADMIN_EMAIL || drivers.some(d => d.email === email)) return alert("This email is already registered.");
    drivers.push({id: Date.now(), name, email, password, status: "Active", createdAt: new Date().toISOString()});
    saveData();
    document.getElementById("signupName").value = "";
    document.getElementById("signupEmail").value = "";
    document.getElementById("signupPassword").value = "";
    showLogin();
    document.getElementById("email").value = email;
    alert("Account created. You can now log in.");
}

function login() {
    const email = document.getElementById("email").value.trim().toLowerCase();
    const password = document.getElementById("password").value;
    if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
        currentUser = {name: "Administrator", email};
        currentRole = "admin";
    } else {
        const driver = drivers.find(d => d.email === email && d.password === password);
        if (!driver) return alert("Incorrect email or password.");
        if (driver.status === "Suspended") return alert("This driver account is suspended.");
        currentUser = driver;
        currentRole = "driver";
    }
    document.getElementById("loginPage").classList.add("hidden");
    document.getElementById("app").classList.remove("hidden");
    document.getElementById("sideUser").textContent = currentUser.name;
    document.getElementById("sideRole").textContent = currentRole === "admin" ? "Administrator" : "Driver";
    document.getElementById("topUser").textContent = currentUser.name;
    document.getElementById("avatarInitial").textContent = currentUser.name.charAt(0).toUpperCase();
    document.getElementById("welcomeTitle").textContent = "Welcome, " + currentUser.name;
    document.querySelectorAll(".admin-only").forEach(el => el.classList.toggle("hidden", currentRole !== "admin"));
    document.getElementById("statFourthLabel").textContent = currentRole === "admin" ? "Registered drivers" : "Your bookings";
    renderAll();
    showPage("dashboard");
}

function logout() {
    currentUser = null;
    currentRole = "";
    document.getElementById("app").classList.add("hidden");
    document.getElementById("loginPage").classList.remove("hidden");
    document.getElementById("password").value = "";
    showLogin();
}

function showPage(page) {
    document.querySelectorAll(".page").forEach(el => el.classList.add("hidden"));
    const target = document.getElementById(page);
    if (!target || (target.classList.contains("admin-only") && currentRole !== "admin")) return;
    target.classList.remove("hidden");
    document.querySelectorAll(".nav-button").forEach(b => b.classList.toggle("active", b.dataset.page === page));
    const titles = {dashboard:"Dashboard",stations:"Charging Stations and Outlets",outlets:"Charging Outlets",reservations:"Reservations",iot:"IoT Monitoring",history:"History & receipts",drivers:"Driver management",reports:"Reports"};
    document.getElementById("pageTitle").textContent = titles[page] || "ChargeSpot";
    renderAll();
}

function renderAll() {
    renderStations();
    renderOutlets();
    renderReservations();
    renderHistory();
    renderDrivers();
    renderDashboard();
    renderReports();
    updateStationSelects();
}

function resetStationForm() {
    editingStationId = null;
    document.getElementById("stationName").value = "";
    document.getElementById("stationLocation").value = "";
    document.getElementById("stationPrice").value = "";
    document.getElementById("stationFormTitle").textContent = "Add a charging station";
    document.getElementById("stationSaveButton").textContent = "Add station";
    document.getElementById("stationCancelButton").classList.add("hidden");
}

function saveStation() {
    const name = document.getElementById("stationName").value.trim();
    const location = document.getElementById("stationLocation").value.trim();
    const price = Number(document.getElementById("stationPrice").value);
    if (!name || !location || !Number.isFinite(price) || price <= 0) return alert("Enter the station name, location and a price greater than zero.");
    if (editingStationId) {
        const station = stations.find(s => s.id === editingStationId);
        if (station) Object.assign(station, {name, location, price});
    } else {
        stations.push({id: Date.now(), name, location, price});
    }
    saveData();
    resetStationForm();
    renderAll();
}

function editStation(id) {
    const s = stations.find(x => x.id === id);
    if (!s) return;
    editingStationId = id;
    document.getElementById("stationName").value = s.name;
    document.getElementById("stationLocation").value = s.location;
    document.getElementById("stationPrice").value = s.price;
    document.getElementById("stationFormTitle").textContent = "Edit charging station";
    document.getElementById("stationSaveButton").textContent = "Save changes";
    document.getElementById("stationCancelButton").classList.remove("hidden");
    document.getElementById("stationName").scrollIntoView({behavior:"smooth", block:"center"});
}

function deleteStation(id) {
    if (!confirm("Delete this station and its outlets and reservations?")) return;
    const outletIds = outlets.filter(o => o.stationId === id).map(o => o.id);
    stations = stations.filter(s => s.id !== id);
    outlets = outlets.filter(o => o.stationId !== id);
    reservations = reservations.filter(r => !outletIds.includes(r.outletId));
    saveData();
    renderAll();
}

function renderStations() {
    const list = document.getElementById("stationsList");
    if (!list) return;
    const q = (document.getElementById("stationSearch")?.value || "").toLowerCase();
    const filtered = stations.filter(s => s.name.toLowerCase().includes(q) || s.location.toLowerCase().includes(q));
    document.getElementById("stationCount").textContent = filtered.length + " station(s)";
    list.innerHTML = filtered.length ? filtered.map(s => `
        <article class="station-card">
            <h3>${escapeHTML(s.name)}</h3>
            <p>⌖ ${escapeHTML(s.location)}</p>
            <div class="price-line">${Number(s.price).toFixed(2)} SAR / kWh</div>
            <p>${outlets.filter(o => o.stationId === s.id).reduce((n,o) => n + o.quantity, 0)} charging devices</p>
            <div class="card-actions">
                <a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.location)}"><button class="outline small-button">View map</button></a>
                ${currentRole === "admin" ? `<button class="outline small-button" onclick="editStation(${s.id})">Edit</button><button class="danger small-button" onclick="deleteStation(${s.id})">Delete</button>` : ""}
            </div>
        </article>`).join("") : `<div class="empty-state">No stations found. ${currentRole === "admin" ? "Add your first charging station above." : "Please check again later."}</div>`;
}

function updateStationSelects() {
    const outletSelect = document.getElementById("outletStation");
    const bookingSelect = document.getElementById("bookingStation");
    const options = stations.map(s => `<option value="${s.id}">${escapeHTML(s.name)}</option>`).join("");
    if (outletSelect) outletSelect.innerHTML = options || `<option value="">Add a station first</option>`;
    if (bookingSelect) {
        const previous = bookingSelect.value;
        bookingSelect.innerHTML = options || `<option value="">No stations available</option>`;
        if (stations.some(s => String(s.id) === previous)) bookingSelect.value = previous;
    }
    updateBookingOutlets();
}

function selectedPlugTypes() {
    return [...document.querySelectorAll('input[name="plugType"]:checked')].map(x => x.value);
}

function setPlugTypes(types) {
    document.querySelectorAll('input[name="plugType"]').forEach(x => x.checked = types.includes(x.value));
}

function resetOutletForm() {
    editingOutletId = null;
    document.getElementById("outletName").value = "";
    document.getElementById("outletQuantity").value = "";
    document.getElementById("outletRate").value = "";
    setPlugTypes([]);
    document.getElementById("outletFormTitle").textContent = "Add charging outlets";
    document.getElementById("outletSaveButton").textContent = "Add outlets";
    document.getElementById("outletCancelButton").classList.add("hidden");
}

function saveOutlet() {
    const name = document.getElementById("outletName").value.trim();
    const stationId = Number(document.getElementById("outletStation").value);
    const quantity = Number(document.getElementById("outletQuantity").value);
    const rate = Number(document.getElementById("outletRate").value);
    const plugTypes = selectedPlugTypes();
    if (!name || !stationId || !Number.isInteger(quantity) || quantity < 1 || !Number.isFinite(rate) || rate <= 0 || !plugTypes.length) {
        return alert("Complete all fields, enter a valid quantity and power, and select at least one plug type.");
    }
    if (editingOutletId) {
        const o = outlets.find(x => x.id === editingOutletId);
        if (o) Object.assign(o, {name, stationId, quantity, rate, plugTypes});
    } else {
        outlets.push({id:Date.now(), name, stationId, quantity, rate, plugTypes, status:"Available"});
    }
    saveData();
    resetOutletForm();
    renderAll();
}

function editOutlet(id) {
    const o = outlets.find(x => x.id === id);
    if (!o) return;
    editingOutletId = id;
    document.getElementById("outletName").value = o.name;
    document.getElementById("outletStation").value = String(o.stationId);
    document.getElementById("outletQuantity").value = o.quantity;
    document.getElementById("outletRate").value = o.rate;
    setPlugTypes(o.plugTypes || []);
    document.getElementById("outletFormTitle").textContent = "Edit charging outlets";
    document.getElementById("outletSaveButton").textContent = "Save changes";
    document.getElementById("outletCancelButton").classList.remove("hidden");
    document.getElementById("outletName").scrollIntoView({behavior:"smooth", block:"center"});
}

function changeOutletStatus(id, status) {
    const o = outlets.find(x => x.id === id);
    if (!o) return;
    const active = reservations.some(r => r.outletId === id && r.status === "Confirmed");
    if (active && status !== "Available") return alert("There is an active reservation for this outlet group. Cancel it first.");
    o.status = status;
    saveData();
    renderAll();
}

function deleteOutlet(id) {
    if (!confirm("Delete this outlet group and its reservations?")) return;
    outlets = outlets.filter(o => o.id !== id);
    reservations = reservations.filter(r => r.outletId !== id);
    saveData();
    renderAll();
}

function renderOutlets() {
    const list = document.getElementById("outletsList");
    if (!list) return;
    list.innerHTML = outlets.length ? outlets.map(o => {
        const station = stations.find(s => s.id === o.stationId);
        const badgeClass = o.status === "Available" ? "" : o.status.toLowerCase();
        return `<article class="list-card"><div class="details">
            <h3>${escapeHTML(o.name)} <span class="badge ${badgeClass}">${escapeHTML(o.status)}</span></h3>
            <p>Station: ${station ? escapeHTML(station.name) : "Unknown"}</p>
            <p>Devices: <b>${o.quantity}</b> &nbsp; | &nbsp; Power: <b>${o.rate} kW</b></p>
            <p>Plug types: ${escapeHTML((o.plugTypes || []).join(", "))}</p>
        </div>
        <div class="card-actions">
            ${currentRole === "admin" ? `<select class="small-button" onchange="changeOutletStatus(${o.id},this.value)"><option ${o.status==="Available"?"selected":""}>Available</option><option ${o.status==="Occupied"?"selected":""}>Occupied</option><option ${o.status==="Maintenance"?"selected":""}>Maintenance</option></select><button class="outline small-button" onclick="editOutlet(${o.id})">Edit</button><button class="danger small-button" onclick="deleteOutlet(${o.id})">Delete</button>` : `<span class="muted">For booking, use Reservations</span>`}
        </div></article>`;
    }).join("") : `<div class="empty-state">No charging outlets have been added yet.</div>`;
}

function updateBookingOutlets() {
    const stationId = Number(document.getElementById("bookingStation")?.value);
    const select = document.getElementById("bookingOutlet");
    if (!select) return;
    const choices = outlets.filter(o => o.stationId === stationId && o.status === "Available" && Number(o.totalQuantity || o.quantity) > 0);
    select.innerHTML = choices.map(o => `<option value="${o.id}">${escapeHTML(o.name)} — ${escapeHTML((o.plugTypes || []).join("/"))} — ${o.quantity} available</option>`).join("") || `<option value="">No available outlets</option>`;
    updatePriceEstimate();
}

function updatePriceEstimate() {
    const stationId = Number(document.getElementById("bookingStation")?.value);
    const energy = Number(document.getElementById("energyNeeded")?.value);
    const station = stations.find(s => s.id === stationId);
    const price = station ? station.price : 0;
    const amount = energy > 0 && price > 0 ? energy * price : 0;
    document.getElementById("estimatedPrice").textContent = amount.toFixed(2) + " SAR";
    document.getElementById("estimateDetails").textContent = station ? `${price.toFixed(2)} SAR/kWh × ${energy > 0 ? energy : 0} kWh` : "Choose a station and enter the energy needed.";
}

function createReservation() {
    if (currentRole !== "driver") return alert("Only driver accounts can create bookings.");
    const outletId = Number(document.getElementById("bookingOutlet").value);
    const energy = Number(document.getElementById("energyNeeded").value);
    const outlet = outlets.find(o => o.id === outletId);
    const station = outlet ? stations.find(s => s.id === outlet.stationId) : null;
    if (!outlet || !station || outlet.status !== "Available" || outlet.quantity < 1) return alert("Please choose an available outlet.");
    if (!Number.isFinite(energy) || energy <= 0) return alert("Enter the energy you need in kWh.");
    const price = Number((energy * station.price).toFixed(2));
    const reservation = {id:Date.now(), driverId:currentUser.id, driver:currentUser.name, stationId:station.id, stationName:station.name, outletId:outlet.id, outletName:outlet.name, energy, unitPrice:station.price, total:price, date:new Date().toLocaleString(), status:"Confirmed", paymentStatus:"Unpaid", paymentDate:""};
    reservations.push(reservation);
    outlet.quantity -= 1;
    if (outlet.quantity === 0) outlet.status = "Occupied";
    saveData();
    document.getElementById("energyNeeded").value = "";
    renderAll();
    alert(`Reservation confirmed. Estimated total: ${price.toFixed(2)} SAR. Payment is simulated.`);
}

function confirmPayment(id) {
    const r = reservations.find(x => x.id === id);
    if (!r || r.paymentStatus === "Paid") return;
    if (currentRole !== "admin" && r.driverId !== currentUser.id) return alert("You can only pay for your own reservation.");
    const message = currentRole === "admin"
        ? "Confirm that payment has been received?"
        : `Confirm demo payment of ${Number(r.total).toFixed(2)} SAR?`;
    if (!confirm(message)) return;
    r.paymentStatus = "Paid";
    r.paymentDate = new Date().toLocaleString();
    r.paymentReference = "CS-" + String(r.id).slice(-8);
    saveData();
    renderAll();
    alert("Payment confirmed successfully.");
}

function cancelReservation(id) {
    const r = reservations.find(x => x.id === id);
    if (!r || r.status !== "Confirmed") return;
    if (currentRole !== "admin" && r.driverId !== currentUser.id) return alert("You can only cancel your own reservation.");
    if (!confirm("Cancel this reservation?")) return;
    r.status = "Cancelled";
    const o = outlets.find(x => x.id === r.outletId);
    if (o) {
        o.quantity += 1;
        if (o.status === "Occupied") o.status = "Available";
    }
    history.unshift({...r, action:"Cancelled", actionDate:new Date().toLocaleString()});
    saveData();
    renderAll();
}

function checkInReservation(id) {
    const r = reservations.find(x => x.id === id);
    if (!r || r.status !== "Confirmed") return;
    if (currentRole !== "admin" && r.driverId !== currentUser.id) return alert("You can only check in to your own reservation.");
    r.status = "Completed";
    r.completedAt = new Date().toLocaleString();
    history.unshift({...r, action:"Completed", actionDate:r.completedAt});
    saveData();
    renderAll();
    alert("Check-in recorded. A demo digital receipt is available in History & Receipts.");
}

function renderReservations() {
    reservations.forEach(r => {
        if (!r.paymentStatus) r.paymentStatus = "Unpaid";
    });
    const list = document.getElementById("reservationsList");
    if (!list) return;
    const visible = currentRole === "admin" ? reservations : reservations.filter(r => r.driverId === currentUser?.id);
    document.getElementById("reservationDescription").textContent = currentRole === "admin" ? "All driver reservations." : "Your reservations.";
    list.innerHTML = visible.length ? visible.slice().reverse().map(r => `
        <article class="list-card"><div class="details">
            <h3>${escapeHTML(r.stationName)} — ${escapeHTML(r.outletName)} <span class="badge ${r.status.toLowerCase()}">${escapeHTML(r.status)}</span> <span class="badge ${r.paymentStatus === "Paid" ? "" : "cancelled"}">${escapeHTML(r.paymentStatus || "Unpaid")}</span></h3>
            <p>Driver: ${escapeHTML(r.driver)} | ${escapeHTML(r.date)}</p>
            <p>Energy requested: <b>${r.energy} kWh</b> | Unit price: <b>${Number(r.unitPrice).toFixed(2)} SAR/kWh</b></p>
            <p>Estimated total: <b>${Number(r.total).toFixed(2)} SAR</b></p>
            ${r.paymentStatus === "Paid" ? `<p>Payment confirmed: ${escapeHTML(r.paymentDate || "")} | Ref: ${escapeHTML(r.paymentReference || "")}</p>` : `<p class="muted">Payment is still pending.</p>`}
        </div><div class="card-actions">
            ${r.paymentStatus !== "Paid" ? `<button class="success small-button" onclick="confirmPayment(${r.id})">${currentRole === "admin" ? "Confirm received" : "Confirm payment"}</button>` : ""}
            ${r.status === "Confirmed" ? `<button class="outline small-button" onclick="checkInReservation(${r.id})">Check in</button><button class="danger small-button" onclick="cancelReservation(${r.id})">Cancel</button>` : ""}
        </div></article>`).join("") : `<div class="empty-state">No reservations yet.</div>`;
}

function renderHistory() {
    history.forEach(r => {
        if (!r.paymentStatus) r.paymentStatus = "Unpaid";
    });
    const list = document.getElementById("historyList");
    if (!list) return;
    const visible = currentRole === "admin" ? history : history.filter(r => r.driverId === currentUser?.id);
    list.innerHTML = visible.length ? visible.map(r => `
        <article class="list-card"><div class="details">
            <h3>Digital receipt — ${escapeHTML(r.stationName)} <span class="badge ${r.action.toLowerCase()}">${escapeHTML(r.action)}</span> <span class="badge ${(r.paymentStatus || "Unpaid") === "Paid" ? "" : "cancelled"}">${escapeHTML(r.paymentStatus || "Unpaid")}</span></h3>
            <p>Driver: ${escapeHTML(r.driver)} | ${escapeHTML(r.actionDate || r.date)}</p>
            <p>${escapeHTML(r.outletName)} | ${r.energy} kWh</p>
            <p>Estimated amount: <b>${Number(r.total).toFixed(2)} SAR</b></p>
            <p>Payment: ${escapeHTML(r.paymentDate || "Not paid")} ${r.paymentReference ? "| Ref: " + escapeHTML(r.paymentReference) : ""}</p>
        </div><button class="outline small-button" onclick="printReceipt(${r.id})">Print receipt</button></article>`).join("") : `<div class="empty-state">Your booking history and receipts will appear here.</div>`;
}

function printReceipt(id) {
    const r = history.find(x => x.id === id);
    if (!r) return;
    const w = window.open("", "_blank");
    if (!w) return alert("Please allow pop-ups to print the receipt.");
    w.document.write(`<html><head><title>ChargeSpot Receipt</title><style>body{font-family:Arial;padding:35px;color:#17364a}h1{color:#0284c7}hr{border:0;border-top:1px solid #ddd;margin:20px 0}</style></head><body><h1>⚡ ChargeSpot</h1><h2>Digital receipt</h2><hr><p>Driver: ${escapeHTML(r.driver)}</p><p>Station: ${escapeHTML(r.stationName)}</p><p>Outlet: ${escapeHTML(r.outletName)}</p><p>Energy: ${r.energy} kWh</p><p>Unit price: ${Number(r.unitPrice).toFixed(2)} SAR/kWh</p><h2>Total: ${Number(r.total).toFixed(2)} SAR</h2><p>Status: ${escapeHTML(r.action)}</p><p>Payment: ${escapeHTML(r.paymentStatus || "Unpaid")}</p><p>Payment date: ${escapeHTML(r.paymentDate || "Not paid")}</p><p>Date: ${escapeHTML(r.actionDate || r.date)}</p></body></html>`);
    w.document.close();
    w.print();
}

function renderDrivers() {
    const list = document.getElementById("driversList");
    if (!list) return;
    list.innerHTML = drivers.length ? drivers.map(d => `
        <article class="list-card"><div class="details"><h3>${escapeHTML(d.name)} <span class="badge ${d.status === "Suspended" ? "suspended" : ""}">${escapeHTML(d.status)}</span></h3><p>${escapeHTML(d.email)}</p></div>
        <button class="${d.status === "Suspended" ? "success" : "danger"} small-button" onclick="toggleDriver(${d.id})">${d.status === "Suspended" ? "Reactivate" : "Suspend"}</button></article>`).join("") : `<div class="empty-state">No drivers have registered yet.</div>`;
}

function toggleDriver(id) {
    const d = drivers.find(x => x.id === id);
    if (!d) return;
    d.status = d.status === "Suspended" ? "Active" : "Suspended";
    saveData();
    renderDrivers();
}

function renderDashboard() {
    const available = outlets.reduce((sum,o) => sum + (o.status === "Available" ? o.quantity : 0), 0);
    document.getElementById("statStations").textContent = stations.length;
    document.getElementById("statAvailable").textContent = available;
    document.getElementById("statReservations").textContent = currentRole === "admin" ? reservations.length : reservations.filter(r => r.driverId === currentUser?.id).length;
    document.getElementById("statFourth").textContent = currentRole === "admin" ? drivers.length : history.filter(r => r.driverId === currentUser?.id).length;
    const featured = document.getElementById("dashboardStations");
    const visible = stations.slice(0,4);
    featured.innerHTML = visible.length ? visible.map(s => `<article class="station-card"><h3>${escapeHTML(s.name)}</h3><p>⌖ ${escapeHTML(s.location)}</p><div class="price-line">${Number(s.price).toFixed(2)} SAR / kWh</div><p>${outlets.filter(o => o.stationId === s.id).reduce((n,o) => n + o.quantity,0)} available devices</p><button class="outline small-button" onclick="showPage('stations')">View details</button></article>`).join("") : `<div class="empty-state">No charging stations yet.</div>`;
}

function renderReports() {
    if (currentRole !== "admin") return;
    document.getElementById("reportBookings").textContent = reservations.length;
    document.getElementById("reportCompleted").textContent = reservations.filter(r => r.status === "Completed").length;
    const revenue = history.filter(r => r.action === "Completed").reduce((sum,r) => sum + Number(r.total || 0),0);
    document.getElementById("reportRevenue").textContent = revenue.toFixed(2) + " SAR";
    document.getElementById("reportMaintenance").textContent = outlets.filter(o => o.status === "Maintenance").reduce((sum,o) => sum + o.quantity,0);
    document.getElementById("reportUnpaid").textContent = reservations.filter(r => (r.paymentStatus || "Unpaid") !== "Paid").length;
    const activity = document.getElementById("reportActivity");
    const recent = reservations.slice().reverse().slice(0,8);
    activity.innerHTML = recent.length ? recent.map(r => `<article class="list-card"><div class="details"><h3>${escapeHTML(r.stationName)}</h3><p>${escapeHTML(r.driver)} · ${escapeHTML(r.date)}</p><p>${r.energy} kWh · ${Number(r.total).toFixed(2)} SAR · ${escapeHTML(r.status)}</p></div></article>`).join("") : `<div class="empty-state">No booking activity yet.</div>`;
}

document.addEventListener("DOMContentLoaded", () => {
    updateStationSelects();
});

/* ================= CHARGESPOT FEATURE ADDITIONS =================
   This extension is intentionally appended: the original project functions
   remain in place and the additions wrap/extend their behaviour. */
let csComplaints = JSON.parse(localStorage.getItem("cs_complaints") || "[]");
let csReportPeriod = "daily";

function csSaveExtra() {
    localStorage.setItem("cs_complaints", JSON.stringify(csComplaints));
    saveData();
}
function csDateTime(value) { return value ? new Date(value) : null; }
function csFormatDate(value) {
    const d = csDateTime(value);
    return d && !Number.isNaN(d.getTime()) ? d.toLocaleString() : "Not set";
}
function csIsAvailable(outlet, start, end, exceptId) {
    if (!outlet || outlet.status === "Maintenance") return false;
    const active = reservations.filter(r => r.outletId === outlet.id && ["Confirmed", "Charging"].includes(r.status));
    const capacity = Number(outlet.totalQuantity || (Number(outlet.quantity || 0) + active.length));
    outlet.totalQuantity = capacity;
    const overlapping = active.filter(r => r.id !== exceptId && r.startAt && r.endAt)
        .filter(r => new Date(start) < new Date(r.endAt) && new Date(end) > new Date(r.startAt)).length;
    return overlapping < capacity;
}
function csReleaseReservation(r) {
    r.deviceReleased = true;
}
function csExpireReservations() {
    const now = Date.now(); let changed = false;
    reservations.forEach(r => {
        if (r.status === "Confirmed" && r.startAt) {
            const deadline = new Date(r.startAt).getTime() + 15 * 60000;
            if (now > deadline) {
                r.status = "Expired"; r.expiredAt = new Date().toISOString();
                csReleaseReservation(r);
                history.unshift({...r, action:"Expired - no show", actionDate:new Date().toLocaleString()});
                changed = true;
            }
        }
        if (r.status === "Charging" && r.endAt && now >= new Date(r.endAt).getTime()) {
            r.status = "Completed"; r.completedAt = new Date().toISOString();
            r.actualEnergy = Number(r.energy); r.finalTotal = Number((r.actualEnergy * r.unitPrice).toFixed(2));
            csReleaseReservation(r);
            history.unshift({...r, action:"Completed", actionDate:new Date().toLocaleString(), total:r.finalTotal});
            changed = true;
        }
    });
    if (changed) { csSaveExtra(); renderAll(); }
}
function csInstallAdditions() {
    const booking = document.getElementById("bookingPanel");
    if (!booking || document.getElementById("csScheduleFields")) return;
    const schedule = document.createElement("div");
    schedule.id = "csScheduleFields"; schedule.className = "form-grid cs-extra-grid";
    schedule.innerHTML = `<div><label for="csBookingDate">Booking date</label><input id="csBookingDate" type="date"></div><div><label for="csStartTime">Start time</label><input id="csStartTime" type="time"></div><div><label for="csEndTime">End time</label><input id="csEndTime" type="time"></div>`;
    const grid = booking.querySelector(".form-grid"); grid.after(schedule);
    const filter = document.createElement("div"); filter.className = "cs-filter-row";
    filter.innerHTML = `<input id="csStationFilter" placeholder="Search station name or area" aria-label="Search station" oninput="csRenderStationCards()"><select id="csAvailabilityFilter" aria-label="Availability filter" onchange="csRenderStationCards()"><option value="all">All availability</option><option value="available">Available only</option><option value="unavailable">Unavailable only</option></select><select id="csPlugFilter" aria-label="Plug type filter" onchange="csRenderStationCards()"><option value="all">All charger types</option><option>Type 1</option><option>Type 2</option><option>CCS</option><option>CHAdeMO</option><option>GB/T</option></select></div><div id="csFilteredStations" class="station-grid"></div>`;
    document.getElementById("stationsList").before(filter);
    const complaintNav = document.createElement("button"); complaintNav.className="nav-button"; complaintNav.dataset.page="complaints"; complaintNav.innerHTML="⚑ <span>Fault reports</span>"; complaintNav.onclick=()=>showPage("complaints");
    document.querySelector(".sidebar .nav-label").after(complaintNav);
    const complaintPage = document.createElement("section"); complaintPage.id="complaints"; complaintPage.className="page hidden";
    complaintPage.innerHTML = `<div class="section-heading"><div><h3>Fault reports</h3><p>Report a station or charging device issue.</p></div></div><div id="csComplaintForm" class="form-panel"><h3>Submit a fault report</h3><div class="form-grid"><div><label>Station</label><select id="csComplaintStation"></select></div><div><label>Charging outlet</label><select id="csComplaintOutlet"></select></div><div><label>Issue type</label><select id="csComplaintType"><option>Charger not working</option><option>Connector damage</option><option>Payment problem</option><option>Station access</option><option>Other</option></select></div></div><label>Description</label><textarea id="csComplaintText" rows="3" placeholder="Describe the issue"></textarea><div class="form-actions"><button class="primary" onclick="csSubmitComplaint()">Send report</button></div></div><div class="section-heading"><div><h3>Reports received</h3><p>Visible to administration and the reporting driver.</p></div></div><div id="csComplaintsList" class="list-stack"></div>`;
    document.querySelector(".main").append(complaintPage);
    const driversList=document.getElementById("driversList");
    if(driversList){const adminReports=document.createElement("div");adminReports.id="csAdminComplaints";adminReports.className="form-panel admin-only";adminReports.innerHTML='<h3>Driver fault reports</h3><div id="csAdminComplaintsList" class="list-stack"></div>';driversList.after(adminReports);}
    const paymentModal=document.createElement("div");paymentModal.id="csPaymentModal";paymentModal.className="cs-modal hidden";
    paymentModal.innerHTML='<form id="csPaymentForm" class="cs-modal-card"><button type="button" class="cs-modal-close" onclick="csClosePayment()" aria-label="Close">×</button><h3>Simulated card payment</h3><p class="muted">Demo only. Use fictional card details; no charge is made.</p><label>Cardholder name</label><input id="csCardName" autocomplete="off" required><label>Card number</label><input id="csCardNumber" inputmode="numeric" maxlength="19" placeholder="1234 5678 9012 3456" required><div class="form-grid"><div><label>Expiry (MM/YY)</label><input id="csCardExpiry" placeholder="MM/YY" maxlength="5" required></div><div><label>CVV</label><input id="csCardCvv" inputmode="numeric" maxlength="4" required></div></div><div class="form-actions"><button class="primary" type="submit">Pay now</button><button class="outline" type="button" onclick="csClosePayment()">Cancel</button></div></form>';
    document.body.append(paymentModal);
    document.getElementById("csPaymentForm").addEventListener("submit",csProcessPayment);
    const reportStats=document.querySelector("#reports .stat-grid");
    if(reportStats){const faultStat=document.createElement("div");faultStat.className="stat-card";faultStat.innerHTML='<span>Fault reports in period</span><strong id="csReportFaults">0</strong>';reportStats.append(faultStat);}
    const reportPanel = document.querySelector("#reports .form-panel");
    if (reportPanel) {
        const controls=document.createElement("div"); controls.className="cs-period-controls";
        controls.innerHTML=`<button class="outline small-button" onclick="csSetReportPeriod('daily')">Daily</button><button class="outline small-button" onclick="csSetReportPeriod('weekly')">Weekly</button><button class="outline small-button" onclick="csSetReportPeriod('monthly')">Monthly</button><span id="csReportPeriodLabel">Daily report</span>`;
        reportPanel.prepend(controls);
    }
    const date = document.getElementById("csBookingDate");
    if (date) date.min = new Date().toISOString().slice(0,10);
    const oldShowPage = showPage;
    window.showPage = function(page) { oldShowPage(page); if (page === "complaints") csRenderComplaints(); };
    // Put booking first for drivers and open it directly after login.
    const bookingNav = document.querySelector('.nav-button[data-page="reservations"]');
    const firstNav = document.querySelector('.sidebar .nav-label');
    if (bookingNav && firstNav) firstNav.after(bookingNav);
    const oldLogin = login;
    window.login = function() { oldLogin(); if (currentUser) { if (currentRole === "driver") { showPage("reservations"); } } };
    const oldRenderAll = renderAll;
    window.renderAll = function() { oldRenderAll(); csUpdateComplaintSelects(); csRenderComplaints(); csRenderStationCards(); csRefreshReport(); };
    csUpdateComplaintSelects(); csRenderComplaints(); csRenderStationCards();
    setInterval(csExpireReservations, 15000);
}
function csRenderStationCards() {
    const box = document.getElementById("stationsList");
    if (!box) return;
    const q = (document.getElementById("csStationFilter")?.value || "").trim().toLowerCase();
    const availability = document.getElementById("csAvailabilityFilter")?.value || "all";
    const plug = document.getElementById("csPlugFilter")?.value || "all";
    const data = stations.filter(s => {
        const groups = outlets.filter(o => o.stationId === s.id);
        const free = groups.some(o => o.status === "Available" && o.quantity > 0);
        return (s.name + " " + s.location).toLowerCase().includes(q)
            && (availability === "all" || (availability === "available" ? free : !free))
            && (plug === "all" || groups.some(o => (o.plugTypes || []).includes(plug)));
    });
    const count = document.getElementById("stationCount");
    if (count) count.textContent = `${data.length} station(s)`;
    box.innerHTML = data.length ? data.map(s => {
        const available = outlets.filter(o => o.stationId === s.id && o.status === "Available").reduce((n, o) => n + o.quantity, 0);
        const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.location)}`;
        const actions = currentRole === "admin"
            ? `<a target="_blank" rel="noopener" href="${mapUrl}"><button class="outline small-button">View map</button></a><button class="outline small-button" onclick="editStation(${s.id})">Edit</button><button class="danger small-button" onclick="deleteStation(${s.id})">Delete</button>`
            : `<button class="primary small-button" ${available === 0 ? "disabled" : ""} onclick="document.getElementById('bookingStation').value='${s.id}';updateBookingOutlets();showPage('reservations')">Book this station</button>`;
        return `<article class="station-card"><h3>${escapeHTML(s.name)}</h3><p>⌖ ${escapeHTML(s.location)}</p><div class="price-line">${Number(s.price).toFixed(2)} SAR / kWh</div><p>${available} available devices</p><p class="muted">Charger status: ${groups.map(o=>`${escapeHTML(o.name)} — ${escapeHTML(o.iotStatus||o.status)}`).join(" · ")||"No outlets added"}</p><div class="card-actions">${actions}</div></article>`;
    }).join("") : `<div class="empty-state">No stations match these filters.</div>`;
}

function csUpdateComplaintSelects() {
    const s=document.getElementById("csComplaintStation"), o=document.getElementById("csComplaintOutlet"); if(!s||!o)return;
    s.innerHTML=stations.map(x=>`<option value="${x.id}">${escapeHTML(x.name)}</option>`).join("")||'<option value="">No stations</option>';
    o.innerHTML=outlets.map(x=>`<option value="${x.id}">${escapeHTML(x.name)}</option>`).join("")||'<option value="">No outlets</option>';
}
function csSubmitComplaint() {
    const station=stations.find(s=>s.id===Number(document.getElementById("csComplaintStation").value));
    const outlet=outlets.find(o=>o.id===Number(document.getElementById("csComplaintOutlet").value));
    const description=document.getElementById("csComplaintText").value.trim();
    if(!station||!outlet||!description)return alert("Choose a station and outlet and describe the issue.");
    csComplaints.unshift({id:Date.now(),driverId:currentUser.id,driver:currentUser.name,stationId:station.id,stationName:station.name,outletId:outlet.id,outletName:outlet.name,type:document.getElementById("csComplaintType").value,description,status:"New",createdAt:new Date().toISOString()});
    document.getElementById("csComplaintText").value="";csSaveExtra();csRenderComplaints();alert("Your fault report has been sent to administration.");
}
function csSetComplaintStatus(id,status){if(currentRole!=="admin")return;const c=csComplaints.find(x=>x.id===id);if(!c)return;c.status=status;csSaveExtra();csRenderComplaints();}
function csRenderComplaints(){const list=document.getElementById("csComplaintsList");if(!list)return;const rows=currentRole==="admin"?csComplaints:csComplaints.filter(c=>c.driverId===currentUser?.id);list.innerHTML=rows.length?rows.map(c=>`<article class="list-card"><div class="details"><h3>${escapeHTML(c.type)} <span class="badge">${escapeHTML(c.status)}</span></h3><p>${escapeHTML(c.stationName)} — ${escapeHTML(c.outletName)} · ${escapeHTML(c.driver)}</p><p>${escapeHTML(c.description)}</p><p>${csFormatDate(c.createdAt)}</p></div>${currentRole==="admin"?`<select class="small-button" onchange="csSetComplaintStatus(${c.id},this.value)"><option ${c.status==="New"?"selected":""}>New</option><option ${c.status==="Under Review"?"selected":""}>Under Review</option><option ${c.status==="Resolved"?"selected":""}>Resolved</option></select>`:""}</article>`).join(""):`<div class="empty-state">No fault reports yet.</div>`;const adminList=document.getElementById("csAdminComplaintsList");if(adminList)adminList.innerHTML=currentRole==="admin"?(csComplaints.length?csComplaints.map(c=>`<article class="list-card"><div class="details"><h3>${escapeHTML(c.type)} <span class="badge">${escapeHTML(c.status)}</span></h3><p>${escapeHTML(c.stationName)} — ${escapeHTML(c.outletName)} · ${escapeHTML(c.driver)}</p><p>${escapeHTML(c.description)}</p></div><select class="small-button" onchange="csSetComplaintStatus(${c.id},this.value)"><option ${c.status==="New"?"selected":""}>New</option><option ${c.status==="Under Review"?"selected":""}>Under Review</option><option ${c.status==="Resolved"?"selected":""}>Resolved</option></select></article>`).join(""):`<div class="empty-state">No driver fault reports.</div>`):"";}
function csSetReportPeriod(period){csReportPeriod=period;csRefreshReport();}
function csRefreshReport(){if(currentRole!=="admin")return;const label=document.getElementById("csReportPeriodLabel");if(label)label.textContent={daily:"Daily report",weekly:"Weekly report",monthly:"Monthly report"}[csReportPeriod];const box=document.getElementById("reportActivity");if(!box)return;const now=new Date();const rows=reservations.filter(r=>{const d=new Date(r.createdAt||r.startAt||r.date);if(Number.isNaN(d.getTime()))return false;if(csReportPeriod==="daily")return d.toDateString()===now.toDateString();if(csReportPeriod==="weekly")return (now-d)<=7*86400000&&(now-d)>=0;return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();});document.getElementById("reportBookings").textContent=rows.length;document.getElementById("reportCompleted").textContent=rows.filter(r=>r.status==="Completed").length;document.getElementById("reportRevenue").textContent=rows.filter(r=>r.status==="Completed").reduce((sum,r)=>sum+Number(r.finalTotal||r.total||0),0).toFixed(2)+" SAR";document.getElementById("reportUnpaid").textContent=rows.filter(r=>r.paymentStatus!=="Paid").length;const faultCount=csComplaints.filter(c=>{const d=new Date(c.createdAt);if(csReportPeriod==="daily")return d.toDateString()===now.toDateString();if(csReportPeriod==="weekly")return (now-d)<=7*86400000&&(now-d)>=0;return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();}).length;if(document.getElementById("csReportFaults"))document.getElementById("csReportFaults").textContent=faultCount;box.innerHTML=rows.length?rows.map(r=>`<article class="list-card"><div class="details"><h3>${escapeHTML(r.stationName)} — ${escapeHTML(r.driver)}</h3><p>${csFormatDate(r.startAt||r.createdAt)} · ${r.energy} kWh · ${Number(r.total).toFixed(2)} SAR · ${escapeHTML(r.status)}</p></div></article>`).join(""):`<div class="empty-state">No bookings in this ${csReportPeriod} period.</div>`;}

// Extend the existing reservation creation with scheduling and overlap checks.
const csOriginalCreateReservation=createReservation;
window.createReservation=function(){
    if(currentRole!=="driver")return alert("Only driver accounts can create bookings.");
    const date=document.getElementById("csBookingDate")?.value, start=document.getElementById("csStartTime")?.value, end=document.getElementById("csEndTime")?.value;
    if(!date||!start||!end)return alert("Choose the booking date, start time and end time.");
    const startAt=new Date(`${date}T${start}`),endAt=new Date(`${date}T${end}`),now=new Date();
    if(Number.isNaN(startAt.getTime())||endAt<=startAt||startAt<now)return alert("Choose a future start time and an end time after the start time.");
    const outlet=outlets.find(o=>o.id===Number(document.getElementById("bookingOutlet").value));
    const station=outlet?stations.find(s=>s.id===outlet.stationId):null;
    const energy=Number(document.getElementById("energyNeeded").value);
    if(!outlet||!station||outlet.status!=="Available")return alert("Please choose an available outlet.");
    if(!Number.isFinite(energy)||energy<=0)return alert("Enter the energy you need in kWh.");
    if(!csIsAvailable(outlet,startAt,endAt))return alert("All devices in this outlet group are already reserved during that time. Choose another time or charger.");
    const price=Number((energy*station.price).toFixed(2));
    outlet.totalQuantity=Number(outlet.totalQuantity|| (Number(outlet.quantity||0)+reservations.filter(r=>r.outletId===outlet.id&&["Confirmed","Charging"].includes(r.status)).length));
    const reservation={id:Date.now(),driverId:currentUser.id,driver:currentUser.name,stationId:station.id,stationName:station.name,outletId:outlet.id,outletName:outlet.name,energy,unitPrice:station.price,total:price,date:new Date().toLocaleString(),createdAt:new Date().toISOString(),startAt:startAt.toISOString(),endAt:endAt.toISOString(),status:"Confirmed",paymentStatus:"Unpaid",paymentDate:"",deviceReleased:false};
    reservations.push(reservation);csSaveExtra();document.getElementById("energyNeeded").value="";renderAll();
    alert(`Reservation confirmed. Estimated total: ${price.toFixed(2)} SAR. Arrive within 15 minutes after the start time or the reservation will be cancelled automatically.`);
};

// Demo card payment: validate a dummy card locally; never send/store card details.
let csPendingPaymentId=null;
window.csClosePayment=function(){document.getElementById("csPaymentModal")?.classList.add("hidden");csPendingPaymentId=null;};
window.confirmPayment=function(id){
    const r=reservations.find(x=>x.id===id);if(!r||r.paymentStatus==="Paid")return;
    if(currentRole!=="admin"&&r.driverId!==currentUser.id)return alert("You can only pay for your own reservation.");
    if(currentRole==="admin"){if(!confirm("Confirm that payment has been received?"))return;r.paymentStatus="Paid";r.paymentDate=new Date().toLocaleString();r.paymentReference="CS-"+String(r.id).slice(-8);r.paymentMethod="Admin confirmed";csSaveExtra();renderAll();return;}
    csPendingPaymentId=id;document.getElementById("csPaymentModal").classList.remove("hidden");
};
window.csProcessPayment=function(event){
    event.preventDefault();const card=document.getElementById("csCardNumber").value.replace(/\s/g,"");const expiry=document.getElementById("csCardExpiry").value.trim();const cvv=document.getElementById("csCardCvv").value.trim();const holder=document.getElementById("csCardName").value.trim();
    if(!holder||!/^\d{16}$/.test(card)||! /^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)||!/^\d{3,4}$/.test(cvv))return alert("Enter a name, 16-digit demo card number, valid expiry and 3–4 digit CVV.");
    const r=reservations.find(x=>x.id===csPendingPaymentId);if(!r)return csClosePayment();r.paymentStatus="Paid";r.paymentDate=new Date().toLocaleString();r.paymentReference="CS-"+String(r.id).slice(-8);r.paymentMethod="Simulated card";
    // Card number, expiry and CVV are deliberately never persisted.
    csClosePayment();document.getElementById("csPaymentForm").reset();csSaveExtra();renderAll();alert(`Demo payment successful: ${Number(r.total).toFixed(2)} SAR. No money was charged.`);
};

// Check-in starts a charging session; session completion is a separate action.
window.checkInReservation=function(id){const r=reservations.find(x=>x.id===id);if(!r||r.status!=="Confirmed")return;if(currentRole!=="admin"&&r.driverId!==currentUser.id)return alert("You can only check in to your own reservation.");if(r.startAt&&Date.now()<new Date(r.startAt).getTime()-15*60000)return alert("Check-in opens 15 minutes before the reservation.");if(r.startAt&&Date.now()>new Date(r.startAt).getTime()+15*60000)return alert("The 15-minute arrival grace period has ended.");r.status="Charging";r.checkedInAt=new Date().toISOString();r.sessionStartedAt=r.checkedInAt;csSaveExtra();renderAll();alert("Check-in recorded. Your charging session has started.");};
window.csCompleteSession=function(id){const r=reservations.find(x=>x.id===id);if(!r||r.status!=="Charging")return;const actual=prompt(`Enter actual energy delivered in kWh (planned ${r.energy}):`,String(r.energy));if(actual===null)return;const kwh=Number(actual);if(!Number.isFinite(kwh)||kwh<=0)return alert("Enter a valid energy amount.");r.actualEnergy=kwh;r.finalTotal=Number((kwh*r.unitPrice).toFixed(2));r.total=r.finalTotal;r.status="Completed";r.completedAt=new Date().toISOString();csReleaseReservation(r);history.unshift({...r,action:"Completed",actionDate:new Date().toLocaleString()});csSaveExtra();renderAll();alert(`Session completed. Final price: ${r.finalTotal.toFixed(2)} SAR.`);};
window.csEditReservation=function(id){const r=reservations.find(x=>x.id===id);if(!r||r.status!=="Confirmed")return;if(currentRole!=="admin"&&r.driverId!==currentUser.id)return alert("You can only edit your own reservation.");const date=prompt("New date (YYYY-MM-DD):",(r.startAt||"").slice(0,10));if(!date)return;const start=prompt("New start time (HH:MM):",(r.startAt||"").slice(11,16));if(!start)return;const end=prompt("New end time (HH:MM):",(r.endAt||"").slice(11,16));if(!end)return;const a=new Date(`${date}T${start}`),b=new Date(`${date}T${end}`);if(b<=a||a<new Date())return alert("Choose a valid future date and time range.");const o=outlets.find(x=>x.id===r.outletId);if(!csIsAvailable(o,a,b,r.id))return alert("This outlet is already booked for that time.");r.startAt=a.toISOString();r.endAt=b.toISOString();r.date=new Date().toLocaleString()+" (modified)";csSaveExtra();renderAll();};
const csOriginalCancelReservation=cancelReservation;
window.cancelReservation=function(id){const r=reservations.find(x=>x.id===id);if(!r||r.status!=="Confirmed")return;if(currentRole!=="admin"&&r.driverId!==currentUser.id)return alert("You can only cancel your own reservation.");if(!confirm("Cancel this reservation?"))return;r.status="Cancelled";csReleaseReservation(r);history.unshift({...r,action:"Cancelled",actionDate:new Date().toLocaleString()});csSaveExtra();renderAll();};

// Add action controls to the existing reservation cards without replacing their markup.
const csOriginalRenderReservations=renderReservations;
window.renderReservations=function(){csOriginalRenderReservations();const list=document.getElementById("reservationsList");if(!list)return;[...list.querySelectorAll(".list-card")].forEach(card=>{const title=card.querySelector("h3")?.textContent||"";const r=reservations.find(x=>title.includes(x.stationName)&&title.includes(x.outletName)&&card.textContent.includes(x.driver));if(!r)return;const actions=card.querySelector(".card-actions");if(!actions)return;if(r.status==="Confirmed"){const edit=document.createElement("button");edit.className="outline small-button";edit.textContent="Modify";edit.onclick=()=>csEditReservation(r.id);actions.append(edit);}if(r.status==="Charging"){const done=document.createElement("button");done.className="success small-button";done.textContent="Complete session";done.onclick=()=>csCompleteSession(r.id);actions.append(done);}const timing=document.createElement("p");timing.className="muted cs-time-line";timing.textContent=`Scheduled: ${csFormatDate(r.startAt)} – ${r.endAt?new Date(r.endAt).toLocaleTimeString():"Not set"}${r.status==="Confirmed"?" · 15-minute arrival grace period":""}`;card.querySelector(".details")?.append(timing);});};

// Run expiry checks immediately after app startup and keep them current.
document.addEventListener("DOMContentLoaded",csInstallAdditions);

/* ================= IoT + live charging session features ================= */
let csIotRunning = localStorage.getItem("cs_iot_running") === "1";
let csIotEverStarted = localStorage.getItem("cs_iot_ever_started") === "1";
let csIotTimer = null;
let csIotCheckTimer = null;
const CS_IOT_TIMEOUT_MS = 30000;

function csIotSave() {
    localStorage.setItem("cs_iot_running", csIotRunning ? "1" : "0");
    localStorage.setItem("cs_iot_ever_started", csIotEverStarted ? "1" : "0");
    localStorage.setItem("cs_iot_alerts", JSON.stringify(csIotAlerts));
    saveData();
}
let csIotAlerts = JSON.parse(localStorage.getItem("cs_iot_alerts") || "[]");

function csIotInitializeOutlets() {
    outlets.forEach(o => {
        if (!o.iotStatus) o.iotStatus = o.status === "Maintenance" ? "Offline" : (o.status === "Occupied" ? "Charging" : "Available");
        if (!o.lastReportAt) o.lastReportAt = new Date().toISOString();
        if (typeof o.energyReading !== "number") o.energyReading = 0;
    });
}
function csIotStartTimers() {
    if (csIotTimer) clearInterval(csIotTimer);
    if (csIotCheckTimer) clearInterval(csIotCheckTimer);
    csIotTimer = setInterval(csIotTick, 5000);
    csIotCheckTimer = setInterval(csIotCheckSilent, 5000);
}
function csStartIot() {
    csIotRunning = true;
    csIotEverStarted = true;
    const now = new Date().toISOString();
    csIotInitializeOutlets();
    outlets.forEach(o => { o.lastReportAt = now; if (o.iotStatus === "Possible Malfunction") o.iotStatus = "Online"; });
    csIotAlerts = csIotAlerts.filter(a => a.resolved);
    csIotSave(); csIotStartTimers(); csRefreshIot(); renderAll();
}
function csStopIot() {
    csIotRunning = false;
    if (csIotTimer) clearInterval(csIotTimer);
    csIotTimer = null;
    csIotSave(); csRefreshIot();
}
function csIotTick() {
    if (!csIotRunning) return;
    const now = new Date().toISOString();
    csIotInitializeOutlets();
    outlets.forEach(o => {
        o.lastReportAt = now;
        const active = reservations.filter(r => r.outletId === o.id && r.status === "Charging");
        active.forEach(r => {
            const rate = Math.max(1, Number(o.rate || 7));
            const previous = Number(r.actualEnergy || 0);
            const increment = rate * (5 / 3600);
            r.actualEnergy = Math.min(Number(r.energy || 0), Number((previous + increment).toFixed(3)));
            r.runningCost = Number((r.actualEnergy * Number(r.unitPrice || 0)).toFixed(2));
            r.lastEnergyReadingAt = now;
            o.energyReading = Number((Number(o.energyReading || 0) + increment).toFixed(3));
        });
        if (active.length) { o.iotStatus = "Charging"; o.status = "Occupied"; }
    });
    csIotSave();
    csUpdateSessionCards();
    csRefreshIot();
    renderDashboard();
}
function csIotCheckSilent() {
    const now = Date.now(); let changed = false;
    csIotInitializeOutlets();
    outlets.forEach(o => {
        const last = new Date(o.lastReportAt).getTime();
        if (csIotEverStarted && !csIotRunning && Number.isFinite(last) && now - last > CS_IOT_TIMEOUT_MS && o.iotStatus !== "Possible Malfunction") {
            o.iotStatus = "Possible Malfunction";
            const activeAlert = csIotAlerts.find(a => a.outletId === o.id && !a.resolved);
            if (!activeAlert) csIotAlerts.unshift({id:Date.now()+Number(o.id),outletId:o.id,outletName:o.name,stationId:o.stationId,createdAt:new Date().toISOString(),message:"No sensor report received for more than 30 seconds.",resolved:false});
            changed = true;
        }
    });
    if (changed) csIotSave();
    csRefreshIot();
    if (changed) { renderOutlets(); renderStations(); }
}
function csSetIotState(id, state) {
    const o = outlets.find(x => x.id === id); if (!o) return;
    o.iotStatus = state;
    if (state === "Available") o.status = "Available";
    if (state === "Charging") o.status = "Occupied";
    if (state === "Offline" || state === "Possible Malfunction") o.status = "Maintenance";
    o.lastReportAt = new Date().toISOString();
    const oldAlert = csIotAlerts.find(a => a.outletId === id && !a.resolved);
    if (state !== "Possible Malfunction" && oldAlert) oldAlert.resolved = true;
    csIotSave(); csRefreshIot(); renderAll();
}
function csResolveIotAlert(id) {
    const a = csIotAlerts.find(x => x.id === id); if (!a) return;
    a.resolved = true;
    const o = outlets.find(x => x.id === a.outletId);
    if (o && o.iotStatus === "Possible Malfunction") { o.iotStatus = "Offline"; }
    csIotSave(); csRefreshIot(); renderAll();
}
function csRefreshIot() {
    const box = document.getElementById("iotChargerList");
    const alerts = document.getElementById("iotAlertList");
    const online = outlets.filter(o => ["Online","Available","Charging"].includes(o.iotStatus)).length;
    const offline = outlets.filter(o => ["Offline","Possible Malfunction"].includes(o.iotStatus)).length;
    const energy = outlets.reduce((sum,o) => sum + Number(o.energyReading || 0),0);
    const openAlerts = csIotAlerts.filter(a => !a.resolved);
    const set = (id,value) => { const el=document.getElementById(id); if(el)el.textContent=value; };
    set("iotOnline", online); set("iotOffline", offline); set("iotEnergy", energy.toFixed(2)+" kWh"); set("iotAlerts", openAlerts.length);
    const start=document.getElementById("iotStartButton"), stop=document.getElementById("iotStopButton");
    if(start)start.disabled=csIotRunning; if(stop)stop.disabled=!csIotRunning;
    if(box) box.innerHTML = outlets.length ? outlets.map(o => {
        const station=stations.find(s=>s.id===o.stationId);
        const age=o.lastReportAt?Math.max(0,Math.floor((Date.now()-new Date(o.lastReportAt).getTime())/1000)):"—";
        const state=o.iotStatus||"Unknown";
        return `<article class="list-card"><div class="details"><h3>${escapeHTML(o.name)} <span class="badge ${state.toLowerCase().replaceAll(" ","-")}">${escapeHTML(state)}</span></h3><p>Station: ${escapeHTML(station?.name||"Unknown")} · ${Number(o.energyReading||0).toFixed(2)} kWh reported</p><p>Last sensor report: ${age} seconds ago · ${csIotRunning?"Simulator running":"Simulator stopped"}</p></div><div class="card-actions"><select class="small-button" aria-label="Simulated charger state" onchange="csSetIotState(${o.id},this.value)"><option ${state==="Available"?"selected":""}>Available</option><option ${state==="Charging"?"selected":""}>Charging</option><option ${state==="Offline"?"selected":""}>Offline</option></select><button class="outline small-button" onclick="csSetIotState(${o.id},'Available')">Send test update</button></div></article>`;
    }).join("") : `<div class="empty-state">Add a station and outlet first. Sensors will appear here.</div>`;
    if(alerts) alerts.innerHTML = openAlerts.length ? openAlerts.map(a=>`<article class="list-card"><div class="details"><h3>⚠ Possible malfunction: ${escapeHTML(a.outletName)}</h3><p>${escapeHTML(a.message)} · ${csFormatDate(a.createdAt)}</p></div><button class="success small-button" onclick="csResolveIotAlert(${a.id})">Acknowledge</button></article>`).join("") : `<div class="empty-state">No active sensor alerts.</div>`;
}

// Check-in starts a timed session; energy readings are supplied by the IoT simulator.
const csCheckInWithTimer = window.checkInReservation;
window.checkInReservation = function(id) {
    const r=reservations.find(x=>x.id===id); if(!r||r.status!=="Confirmed")return;
    if(currentRole!=="admin"&&r.driverId!==currentUser.id)return alert("You can only check in to your own reservation.");
    const now=Date.now();
    if(r.startAt && now < new Date(r.startAt).getTime()-15*60000)return alert("Check-in opens 15 minutes before the reservation.");
    if(r.startAt && now > new Date(r.startAt).getTime()+15*60000)return alert("The 15-minute arrival grace period has ended.");
    r.status="Charging"; r.checkedInAt=new Date().toISOString(); r.sessionStartedAt=r.checkedInAt;
    r.actualEnergy=Number(r.actualEnergy||0); r.runningCost=Number((r.actualEnergy*r.unitPrice).toFixed(2));
    const outlet=outlets.find(o=>o.id===r.outletId); if(outlet){outlet.iotStatus="Charging";outlet.status="Occupied";}
    csIotSave(); renderAll();
    alert("Check-in successful. Your charging timer has started. Energy and cost update while the IoT simulator is running.");
};
window.csExtendCharging = function(id) {
    const r=reservations.find(x=>x.id===id); if(!r||r.status!=="Charging")return;
    if(currentRole!=="admin"&&r.driverId!==currentUser.id)return alert("You can only extend your own charging session.");
    const minutes=Number(prompt("How many minutes would you like to add? Enter 15, 30 or 60.","15"));
    if(![15,30,60].includes(minutes))return alert("Choose 15, 30 or 60 minutes.");
    const base=Math.max(Date.now(),new Date(r.endAt||Date.now()).getTime());
    r.endAt=new Date(base+minutes*60000).toISOString();
    r.extendedMinutes=Number(r.extendedMinutes||0)+minutes;
    csIotSave(); renderAll();
};
function csFormatRemaining(ms) {
    const sec=Math.max(0,Math.floor(ms/1000));
    const h=String(Math.floor(sec/3600)).padStart(2,"0"),m=String(Math.floor((sec%3600)/60)).padStart(2,"0"),s=String(sec%60).padStart(2,"0");
    return `${h}:${m}:${s}`;
}
function csUpdateSessionCards() {
    document.querySelectorAll("[data-session-id]").forEach(card=>{
        const id=Number(card.dataset.sessionId),r=reservations.find(x=>x.id===id); if(!r||r.status!=="Charging")return;
        const remaining=new Date(r.endAt).getTime()-Date.now();
        const time=card.querySelector(".cs-session-time"); if(time)time.textContent=csFormatRemaining(remaining);
        const pct= Math.min(100,Math.max(0,Number(r.energy)>0?(Number(r.actualEnergy||0)/Number(r.energy))*100:0));
        const energy=card.querySelector(".cs-session-energy"); if(energy)energy.textContent=`${pct.toFixed(1)}% energy charged · ${Number(r.actualEnergy||0).toFixed(2)} / ${Number(r.energy).toFixed(2)} kWh`;
        const cost=card.querySelector(".cs-session-cost"); if(cost)cost.textContent=`Running cost: ${Number(r.runningCost||0).toFixed(2)} SAR`;
        const fill=card.querySelector(".cs-energy-fill"); if(fill)fill.style.width=pct+"%";
        if(remaining<=0){r.status="Completed";r.completedAt=new Date().toISOString();r.finalTotal=Number((Number(r.actualEnergy||0)*Number(r.unitPrice||0)).toFixed(2));r.total=r.finalTotal;const outlet=outlets.find(o=>o.id===r.outletId);if(outlet){outlet.status="Available";outlet.iotStatus="Available";}history.unshift({...r,action:"Completed",actionDate:new Date().toLocaleString()});csIotSave();renderAll();}
    });
}
const csBaseRenderReservations=window.renderReservations;
window.renderReservations=function(){
    csBaseRenderReservations();
    const list=document.getElementById("reservationsList"); if(!list)return;
    const visible=currentRole==="admin"?reservations:reservations.filter(r=>r.driverId===currentUser?.id);
    [...list.querySelectorAll(".list-card")].forEach(card=>{
        const r=visible.slice().reverse().find(x=>card.textContent.includes(x.stationName)&&card.textContent.includes(x.outletName)&&card.textContent.includes(x.driver));
        if(!r)return;
        if(r.status==="Charging"){
            card.dataset.sessionId=String(r.id);
            const pct=Math.min(100,Math.max(0,(Number(r.actualEnergy||0)/Math.max(.001,Number(r.energy||1)))*100));
            const panel=document.createElement("div");panel.className="cs-session-panel";
            panel.innerHTML=`<div class="cs-session-energy">${pct.toFixed(1)}% energy charged · ${Number(r.actualEnergy||0).toFixed(2)} / ${Number(r.energy).toFixed(2)} kWh</div><div class="cs-energy-track"><div class="cs-energy-fill" style="width:${pct}%"></div></div><div class="cs-session-timer-label">Time remaining</div><strong class="cs-session-time">${csFormatRemaining(new Date(r.endAt).getTime()-Date.now())}</strong><p class="cs-session-cost">Running cost: ${Number(r.runningCost||0).toFixed(2)} SAR</p><div class="card-actions"><button class="primary small-button" onclick="csExtendCharging(${r.id})">Extend time</button><button class="success small-button" onclick="csCompleteSession(${r.id})">End charging</button></div>`;
            card.querySelector(".details")?.append(panel);
        }
    });
    csUpdateSessionCards();
};
// Ensure IoT data and timer displays refresh during active sessions.
const csRenderAllBeforeIot=window.renderAll;
window.renderAll=function(){csRenderAllBeforeIot();csIotInitializeOutlets();csRefreshIot();};
const csOldShowPage=window.showPage;
window.showPage=function(page){csOldShowPage(page);if(page==="iot")csRefreshIot();};
setInterval(()=>{csUpdateSessionCards();csRefreshIot();},1000);
csIotInitializeOutlets();
csIotStartTimers();

document.addEventListener("DOMContentLoaded", () => {
    const installedRenderAll = window.renderAll;
    window.renderAll = function() { installedRenderAll(); csIotInitializeOutlets(); csRefreshIot(); };
    const installedShowPage = window.showPage;
    window.showPage = function(page) { installedShowPage(page); if (page === "iot") csRefreshIot(); };
    csIotInitializeOutlets();
    csRefreshIot();
});
