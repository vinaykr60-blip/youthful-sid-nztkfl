import React, { useState, useEffect, useMemo } from "react";
import { initializeApp } from "firebase/app";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  Timestamp,
} from "firebase/firestore";
import {
  getAuth,
  signInWithCustomToken,
  signInAnonymously,
  onAuthStateChanged,
  signOut,
} from "firebase/auth";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Users,
  Truck,
  Settings,
  LogOut,
  Search,
  Plus,
  Trash2,
  MessageSquare,
  Printer,
  Save,
  FileText,
  Database,
  Shield,
  Sparkles,
  UserCircle,
  Download,
} from "lucide-react";

// --- CONFIGURATION ---
const firebaseConfig = {
  apiKey: "AIzaSyCP8RQBPzYgmwXT8IT1nPIkDUbT27mB4iY",
  authDomain: "pharmaiq-53d41.firebaseapp.com",
  projectId: "pharmaiq-53d41",
  storageBucket: "pharmaiq-53d41.firebasestorage.app",
  messagingSenderId: "474596033839",
  appId: "1:474596033839:web:1e6615577604f4de9dcdda",
  measurementId: "G-EKF5FPJFBE",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId =
  typeof __app_id !== "undefined" ? __app_id : "pharmapro-elite-pro";

// --- THEME ---
const THEME = {
  bg: "bg-[#0f172a]",
  card: "bg-[#1e293b]",
  accent: "text-[#c084fc]",
  accentBg: "bg-[#c084fc]",
  border: "border-[#334155]",
  textPrimary: "text-slate-100",
  textSecondary: "text-slate-400",
};

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("dashboard");

  // Data State
  const [inventory, setInventory] = useState([]);
  const [sales, setSales] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [cart, setCart] = useState([]);
  const [pharmacyInfo, setPharmacyInfo] = useState({
    name: "PHARMAPRO MEDICALS",
    address: "123 Health Ave, Wellness District",
    phone: "+91 99999 88888",
    gstin: "27AABCM1234F1Z",
    email: "contact@pharmapro.com",
  });

  const [billingInfo, setBillingInfo] = useState({
    patientName: "",
    place: "",
    mobile: "",
    doctorName: "",
    paymentMode: "Cash",
    discount: 0,
    subMode: "Counter Cash",
  });

  // --- AUTHENTICATION ---
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (
          typeof __initial_auth_token !== "undefined" &&
          __initial_auth_token
        ) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Auth failed:", err);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // --- DATA SYNC ---
  useEffect(() => {
    if (!user) return;

    const paths = {
      inv: collection(db, "artifacts", appId, "public", "data", "inventory"),
      sal: collection(db, "artifacts", appId, "public", "data", "sales"),
      cus: collection(db, "artifacts", appId, "public", "data", "customers"),
      sup: collection(db, "artifacts", appId, "public", "data", "suppliers"),
      prof: doc(
        db,
        "artifacts",
        appId,
        "public",
        "data",
        "settings",
        "pharmacy_profile"
      ),
    };

    const unsubInv = onSnapshot(
      paths.inv,
      (s) => setInventory(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => console.error("Inv Sync Error:", err)
    );
    const unsubSal = onSnapshot(
      paths.sal,
      (s) => setSales(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => console.error("Sales Sync Error:", err)
    );
    const unsubCus = onSnapshot(
      paths.cus,
      (s) => setCustomers(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => console.error("Cust Sync Error:", err)
    );
    const unsubSup = onSnapshot(
      paths.sup,
      (s) => setSuppliers(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => console.error("Sup Sync Error:", err)
    );

    getDoc(paths.prof)
      .then((d) => {
        if (d.exists()) setPharmacyInfo(d.data());
      })
      .catch((err) => console.error("Profile Fetch Error:", err));

    return () => {
      unsubInv();
      unsubSal();
      unsubCus();
      unsubSup();
    };
  }, [user]);

  const totals = useMemo(() => {
    let sub = 0;
    let gstAmount = 0;
    cart.forEach((item) => {
      const price =
        item.type === "Tablet" ? item.mrp / item.unitsPerStrip : item.mrp;
      const lineBase = price * item.qty;
      const lineGst = lineBase * (item.gst / (100 + item.gst));
      sub += lineBase;
      gstAmount += lineGst;
    });
    return {
      subtotal: sub,
      gst: gstAmount,
      grand: sub - (billingInfo.discount || 0),
    };
  }, [cart, billingInfo.discount]);

  const handleSaveSale = async () => {
    if (!user || cart.length === 0) return;
    const invoiceNo = `INV-${Date.now().toString().slice(-6)}`;
    const saleDoc = {
      ...billingInfo,
      items: cart,
      ...totals,
      timestamp: Timestamp.now(),
      invoiceNo,
      staffId: user.uid,
    };

    try {
      await addDoc(
        collection(db, "artifacts", appId, "public", "data", "sales"),
        saleDoc
      );
      for (const item of cart) {
        const invRef = doc(
          db,
          "artifacts",
          appId,
          "public",
          "data",
          "inventory",
          item.id
        );
        const invItem = inventory.find((i) => i.id === item.id);
        if (!invItem) continue;
        const totalSoldTabs =
          item.type === "Tablet" ? item.qty : item.qty * invItem.unitsPerStrip;
        const currentTotalTabs =
          invItem.stockStrips * invItem.unitsPerStrip + invItem.stockLoose;
        const newTotalTabs = currentTotalTabs - totalSoldTabs;
        await updateDoc(invRef, {
          stockStrips: Math.floor(newTotalTabs / invItem.unitsPerStrip),
          stockLoose: newTotalTabs % invItem.unitsPerStrip,
        });
      }
      setCart([]);
    } catch (e) {
      console.error("Save Sale Error:", e);
    }
  };

  if (authLoading)
    return (
      <div className="h-screen flex items-center justify-center bg-[#0f172a] text-white font-black tracking-widest uppercase">
        Initializing Secure Environment...
      </div>
    );

  return (
    <div
      className={`flex h-screen ${THEME.bg} ${THEME.textPrimary} overflow-hidden font-sans`}
    >
      {/* Sidebar with consistent icons */}
      <aside
        className={`w-20 lg:w-64 ${THEME.card} border-r ${THEME.border} flex flex-col no-print transition-all duration-300`}
      >
        <div className="p-6 flex items-center gap-3 border-b border-slate-800">
          <div
            className={`w-10 h-10 ${THEME.accentBg} rounded-xl flex items-center justify-center text-slate-900 shrink-0`}
          >
            <Package size={22} strokeWidth={2.5} />
          </div>
          <span className="text-xl font-black tracking-tighter hidden lg:block uppercase">
            PHARMA<span className={THEME.accent}>PRO</span>
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-2 overflow-y-auto custom-scrollbar">
          <NavItem
            active={activeTab === "dashboard"}
            onClick={() => setActiveTab("dashboard")}
            icon={<LayoutDashboard size={20} />}
            label="Dashboard"
          />
          <NavItem
            active={activeTab === "billing"}
            onClick={() => setActiveTab("billing")}
            icon={<ShoppingCart size={20} />}
            label="Fast Billing"
          />
          <NavItem
            active={activeTab === "inventory"}
            onClick={() => setActiveTab("inventory")}
            icon={<Database size={20} />}
            label="Inventory"
          />
          <NavItem
            active={activeTab === "purchase"}
            onClick={() => setActiveTab("purchase")}
            icon={<Plus size={20} />}
            label="Purchase"
          />
          <NavItem
            active={activeTab === "customers"}
            onClick={() => setActiveTab("customers")}
            icon={<Users size={20} />}
            label="Customers"
          />
          <NavItem
            active={activeTab === "reports"}
            onClick={() => setActiveTab("reports")}
            icon={<FileText size={20} />}
            label="GST Reports"
          />
          <NavItem
            active={activeTab === "admin"}
            onClick={() => setActiveTab("admin")}
            icon={<Settings size={20} />}
            label="Admin Profile"
          />
        </nav>

        <div className="p-4 border-t border-slate-800">
          <button
            onClick={() => signOut(auth)}
            className="w-full flex items-center justify-center lg:justify-start gap-3 p-3 rounded-xl hover:bg-red-500/10 hover:text-red-400 transition-all text-sm font-bold uppercase group"
          >
            <LogOut size={18} className="shrink-0" />
            <span className="hidden lg:block">Logout</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden relative">
        <header
          className={`h-16 bg-[#1e293b]/50 backdrop-blur-md border-b ${THEME.border} flex items-center justify-between px-8 no-print z-10`}
        >
          <div className="flex items-center gap-4">
            <h1 className="text-xs font-black uppercase tracking-[0.2em] text-slate-500">
              {activeTab}
            </h1>
            <div className="flex items-center gap-2 bg-slate-800 rounded-full px-3 py-1 text-[10px] font-bold">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
              SYSTEM ONLINE
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-white uppercase">
                {user?.uid?.slice(0, 8) || "STAFF"}
              </p>
              <p className={`text-[10px] font-bold ${THEME.accent} uppercase`}>
                Administrator
              </p>
            </div>
            <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-purple-500 to-blue-500 border border-white/20"></div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 lg:p-8 custom-scrollbar">
          {activeTab === "dashboard" && (
            <Dashboard
              inventory={inventory}
              sales={sales}
              customers={customers}
            />
          )}
          {activeTab === "billing" && (
            <Billing
              inventory={inventory}
              cart={cart}
              setCart={setCart}
              info={billingInfo}
              setInfo={setBillingInfo}
              totals={totals}
              onSave={handleSaveSale}
            />
          )}
          {activeTab === "inventory" && <InventoryView inventory={inventory} />}
          {activeTab === "purchase" && (
            <PurchaseEntry db={db} appId={appId} user={user} />
          )}
          {activeTab === "reports" && <Reports sales={sales} />}
          {activeTab === "customers" && (
            <CustomerManager
              customers={customers}
              db={db}
              appId={appId}
              user={user}
            />
          )}
          {activeTab === "admin" && (
            <AdminProfile
              info={pharmacyInfo}
              setInfo={setPharmacyInfo}
              db={db}
              appId={appId}
              user={user}
            />
          )}
        </div>
      </main>

      <div className="hidden print:block">
        <PrintInvoice
          cart={cart}
          info={billingInfo}
          totals={totals}
          pharmacy={pharmacyInfo}
        />
      </div>
    </div>
  );
}

// --- SUB-COMPONENTS ---

function NavItem({ active, onClick, icon, label }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-center lg:justify-start gap-3 px-4 py-3.5 rounded-xl transition-all ${
        active
          ? "bg-purple-600 text-white shadow-lg shadow-purple-600/30"
          : "text-slate-400 hover:bg-slate-800 hover:text-white"
      }`}
    >
      <span className="shrink-0">{icon}</span>
      <span className="text-sm font-bold hidden lg:block uppercase tracking-tight">
        {label}
      </span>
    </button>
  );
}

function AdminProfile({ info, setInfo, db, appId, user }) {
  const save = async () => {
    if (!user) return;
    try {
      await setDoc(
        doc(
          db,
          "artifacts",
          appId,
          "public",
          "data",
          "settings",
          "pharmacy_profile"
        ),
        info
      );
      alert("Pharmacy Profile Updated!");
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-[#1e293b] p-8 rounded-[2rem] border border-slate-800 shadow-xl">
        <h2 className="text-xl font-black mb-6 text-white flex items-center gap-3 uppercase tracking-tighter">
          <UserCircle className="text-purple-500" /> Admin Settings
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Pharmacy Name"
            value={info.name}
            onChange={(v) => setInfo({ ...info, name: v })}
          />
          <Input
            label="GSTIN"
            value={info.gstin}
            onChange={(v) => setInfo({ ...info, gstin: v })}
          />
          <div className="md:col-span-2">
            <Input
              label="Address"
              value={info.address}
              onChange={(v) => setInfo({ ...info, address: v })}
            />
          </div>
          <Input
            label="Phone"
            value={info.phone}
            onChange={(v) => setInfo({ ...info, phone: v })}
          />
          <Input
            label="Email"
            value={info.email}
            onChange={(v) => setInfo({ ...info, email: v })}
          />
        </div>
        <button
          onClick={save}
          className="mt-8 w-full py-4 bg-purple-600 rounded-xl font-black text-white hover:bg-purple-700 transition-all uppercase shadow-lg shadow-purple-900/20"
        >
          Save Configuration
        </button>
      </div>
    </div>
  );
}

function CustomerManager({ customers, db, appId, user }) {
  const [showAdd, setShowAdd] = useState(false);
  const [newCus, setNewCus] = useState({
    name: "",
    phone: "",
    email: "",
    points: 0,
    address: "",
  });

  const save = async () => {
    if (!user) return;
    if (!newCus.name || !newCus.phone) return;
    await addDoc(
      collection(db, "artifacts", appId, "public", "data", "customers"),
      newCus
    );
    setShowAdd(false);
    setNewCus({ name: "", phone: "", email: "", points: 0, address: "" });
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-black uppercase tracking-tighter">
          Customer Management
        </h2>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 bg-purple-600 text-white px-6 py-3 rounded-xl text-xs font-black shadow-lg shadow-purple-600/20 uppercase"
        >
          <Plus size={18} /> New Customer
        </button>
      </div>

      {showAdd && (
        <div className="bg-[#1e293b] p-6 rounded-2xl border border-slate-800 animate-in fade-in slide-in-from-top-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input
              label="Name"
              value={newCus.name}
              onChange={(v) => setNewCus({ ...newCus, name: v })}
            />
            <Input
              label="Phone"
              value={newCus.phone}
              onChange={(v) => setNewCus({ ...newCus, phone: v })}
            />
            <Input
              label="Email"
              value={newCus.email}
              onChange={(v) => setNewCus({ ...newCus, email: v })}
            />
            <div className="md:col-span-2">
              <Input
                label="Address"
                value={newCus.address}
                onChange={(v) => setNewCus({ ...newCus, address: v })}
              />
            </div>
            <div className="flex items-end gap-2">
              <button
                onClick={save}
                className="flex-1 py-3 bg-emerald-600 text-white rounded-xl font-black uppercase text-xs"
              >
                Save
              </button>
              <button
                onClick={() => setShowAdd(false)}
                className="px-4 py-3 bg-slate-800 text-white rounded-xl font-black uppercase text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-[#1e293b] rounded-2xl border border-slate-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-800/50 text-[10px] font-black uppercase text-slate-500 tracking-widest">
            <tr>
              <th className="p-4 text-left">Customer</th>
              <th className="p-4 text-left">Contact</th>
              <th className="p-4 text-center">Points</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {customers.map((c) => (
              <tr
                key={c.id}
                className="hover:bg-slate-800/20 transition-colors"
              >
                <td className="p-4">
                  <p className="font-bold text-white uppercase">{c.name}</p>
                  <p className="text-[10px] text-slate-500 font-bold uppercase truncate max-w-[200px]">
                    {c.address || "No Address"}
                  </p>
                </td>
                <td className="p-4 text-xs font-mono text-slate-400">
                  {c.phone}
                </td>
                <td className="p-4 text-center">
                  <span className="bg-purple-500/10 text-purple-400 px-2 py-1 rounded-md text-[10px] font-black">
                    {c.points || 0} PTS
                  </span>
                </td>
                <td className="p-4 text-right">
                  <button
                    onClick={async () =>
                      await deleteDoc(
                        doc(
                          db,
                          "artifacts",
                          appId,
                          "public",
                          "data",
                          "customers",
                          c.id
                        )
                      )
                    }
                    className="text-slate-600 hover:text-red-400 transition-colors"
                  >
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Billing({ inventory, cart, setCart, info, setInfo, totals, onSave }) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);

  useEffect(() => {
    if (search.length > 1) {
      setResults(
        inventory
          .filter((i) => i.name.toLowerCase().includes(search.toLowerCase()))
          .slice(0, 5)
      );
    } else setResults([]);
  }, [search, inventory]);

  const add = (item) => {
    const exists = cart.find((c) => c.id === item.id);
    if (exists) {
      setCart(
        cart.map((c) => (c.id === item.id ? { ...c, qty: c.qty + 1 } : c))
      );
    } else {
      setCart([...cart, { ...item, qty: 1, type: "Strip" }]);
    }
    setSearch("");
    setResults([]);
  };

  return (
    <div className="grid grid-cols-12 gap-6 h-full">
      <div className="col-span-12 lg:col-span-8 space-y-4">
        <div className="bg-[#1e293b] p-4 rounded-2xl border border-slate-800 grid grid-cols-1 md:grid-cols-4 gap-3">
          <Input
            label="Patient"
            value={info.patientName}
            onChange={(v) => setInfo({ ...info, patientName: v })}
            placeholder="Patient Name"
          />
          <Input
            label="Mobile"
            value={info.mobile}
            onChange={(v) => setInfo({ ...info, mobile: v })}
            placeholder="91XXXXXXXX"
          />
          <Input
            label="Place"
            value={info.place}
            onChange={(v) => setInfo({ ...info, place: v })}
            placeholder="City"
          />
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
              Payment
            </label>
            <select
              className="bg-slate-900 border-none rounded-xl p-2.5 text-xs font-bold text-white"
              value={info.paymentMode}
              onChange={(e) =>
                setInfo({ ...info, paymentMode: e.target.value })
              }
            >
              <option>Cash</option>
              <option>UPI / QR</option>
              <option>Card</option>
            </select>
          </div>
        </div>

        <div className="bg-[#1e293b] rounded-2xl border border-slate-800 flex flex-col min-h-[400px]">
          <div className="p-4 border-b border-slate-800 flex items-center gap-3 relative">
            <Search size={20} className="text-slate-500" />
            <input
              className="flex-1 bg-transparent border-none text-xl font-bold outline-none placeholder:text-slate-700 uppercase"
              placeholder="Scan/Type Medicine Name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {results.length > 0 && (
              <div className="absolute top-full left-4 right-4 bg-slate-800 border border-slate-700 z-50 shadow-2xl rounded-xl overflow-hidden mt-1">
                {results.map((i) => (
                  <button
                    key={i.id}
                    onClick={() => add(i)}
                    className="w-full p-3 flex justify-between items-center hover:bg-slate-700 border-b border-slate-700 last:border-0"
                  >
                    <div className="text-left">
                      <p className="font-bold text-white text-sm uppercase">
                        {i.name}
                      </p>
                      <p className="text-[9px] text-slate-500 uppercase">
                        Batch: {i.batch} | Exp: {i.expiry}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-purple-400 text-sm">
                        ₹{i.mrp}
                      </p>
                      <p className="text-[9px] text-slate-500 font-bold">
                        STOCK: {i.stockStrips}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-800/90 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                <tr>
                  <th className="p-3 text-left">Medicine</th>
                  <th className="p-3 text-center">Unit</th>
                  <th className="p-3 text-center">Qty</th>
                  <th className="p-3 text-right">Price</th>
                  <th className="p-3 text-right">Total</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {cart.map((item, idx) => {
                  const unitPrice =
                    item.type === "Tablet"
                      ? item.mrp / item.unitsPerStrip
                      : item.mrp;
                  return (
                    <tr key={idx} className="hover:bg-slate-800/30">
                      <td className="p-3">
                        <p className="font-bold uppercase text-white text-xs">
                          {item.name}
                        </p>
                        <p className="text-[9px] text-slate-500 font-mono">
                          B:{item.batch} | G:{item.gst}%
                        </p>
                      </td>
                      <td className="p-3 text-center">
                        <select
                          className="bg-slate-900 border-none text-[10px] font-bold rounded p-1.5"
                          value={item.type}
                          onChange={(e) =>
                            setCart(
                              cart.map((c, i) =>
                                i === idx ? { ...c, type: e.target.value } : c
                              )
                            )
                          }
                        >
                          <option>Strip</option>
                          <option>Tablet</option>
                        </select>
                      </td>
                      <td className="p-3 text-center">
                        <input
                          type="number"
                          className="w-12 bg-slate-900 border-none rounded p-1 text-center font-bold text-xs"
                          value={item.qty}
                          onChange={(e) =>
                            setCart(
                              cart.map((c, i) =>
                                i === idx
                                  ? { ...c, qty: parseInt(e.target.value) || 1 }
                                  : c
                              )
                            )
                          }
                        />
                      </td>
                      <td className="p-3 text-right font-mono text-slate-400 text-xs">
                        ₹{unitPrice.toFixed(2)}
                      </td>
                      <td className="p-3 text-right font-bold text-purple-400 text-xs">
                        ₹{(unitPrice * item.qty).toFixed(2)}
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() =>
                            setCart(cart.filter((_, i) => i !== idx))
                          }
                          className="text-slate-600 hover:text-red-400 transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="col-span-12 lg:col-span-4">
        <div className="bg-[#1e293b] p-6 rounded-3xl border border-slate-800 shadow-xl sticky top-0">
          <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-4">
            Invoice Totals
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500 uppercase font-bold">
                Taxable
              </span>
              <span className="text-white font-mono">
                ₹{(totals.subtotal - totals.gst).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-500 uppercase font-bold">
                GST Amount
              </span>
              <span className="text-white font-mono">
                ₹{totals.gst.toFixed(2)}
              </span>
            </div>
            <div className="h-px bg-slate-800 my-2"></div>
            <div className="flex justify-between items-end">
              <span className="text-xs font-bold text-white uppercase mb-1">
                Total
              </span>
              <span className="text-3xl font-black text-purple-400 tracking-tighter">
                ₹{totals.grand.toFixed(2)}
              </span>
            </div>
          </div>
          <div className="mt-8 space-y-3">
            <button
              onClick={onSave}
              className="w-full py-4 bg-purple-600 text-white rounded-xl font-black text-lg hover:bg-purple-700 transition-all flex items-center justify-center gap-2 uppercase tracking-tight shadow-lg shadow-purple-600/20"
            >
              <Save size={20} /> Save Bill
            </button>
            <button
              onClick={() => window.print()}
              className="w-full py-3 bg-slate-800 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-slate-700 text-sm uppercase transition-colors"
            >
              <Printer size={16} /> Print Receipt
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Input({ label, value, onChange, placeholder, type = "text" }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-slate-900 border-none rounded-xl p-2.5 text-xs font-bold text-white focus:ring-1 ring-purple-500 placeholder:text-slate-700 transition-all"
        placeholder={placeholder}
      />
    </div>
  );
}

function InventoryView({ inventory }) {
  return (
    <div className="bg-[#1e293b] rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
      <table className="w-full text-sm">
        <thead className="bg-slate-800/50 text-[10px] font-black uppercase text-slate-500 tracking-widest">
          <tr>
            <th className="p-4 text-left">Product</th>
            <th className="p-4 text-center">Batch</th>
            <th className="p-4 text-center">Expiry</th>
            <th className="p-4 text-right">Stock</th>
            <th className="p-4 text-right">MRP</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/50">
          {inventory.map((i) => (
            <tr key={i.id} className="hover:bg-slate-800/20 transition-colors">
              <td className="p-4">
                <p className="font-bold text-white uppercase text-xs">
                  {i.name}
                </p>
                <p className="text-[9px] text-slate-600 font-bold uppercase">
                  {i.generic || "Generic"}
                </p>
              </td>
              <td className="p-4 text-center font-mono text-xs text-slate-500">
                {i.batch}
              </td>
              <td className="p-4 text-center font-mono text-xs text-slate-500">
                {i.expiry}
              </td>
              <td className="p-4 text-right font-bold text-purple-400 text-xs">
                {i.stockStrips} S
              </td>
              <td className="p-4 text-right font-bold text-white text-xs">
                ₹{i.mrp}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PurchaseEntry({ db, appId, user }) {
  const [form, setForm] = useState({
    name: "",
    generic: "",
    batch: "",
    hsn: "",
    expiry: "",
    mrp: 0,
    gst: 12,
    qty: 0,
    unitsPerStrip: 10,
  });

  const save = async (e) => {
    e.preventDefault();
    if (!user || !form.name) return;
    await addDoc(
      collection(db, "artifacts", appId, "public", "data", "inventory"),
      {
        ...form,
        stockStrips: parseInt(form.qty),
        stockLoose: 0,
        createdAt: Timestamp.now(),
      }
    );
    alert("Stock Added!");
    setForm({ ...form, name: "", batch: "", qty: 0 });
  };

  return (
    <div className="max-w-3xl mx-auto bg-[#1e293b] p-8 rounded-3xl border border-slate-800 shadow-xl">
      <h2 className="text-xl font-black mb-6 text-white flex items-center gap-3 uppercase tracking-tighter">
        <Truck className="text-purple-500" /> Stock Purchase Entry
      </h2>
      <form onSubmit={save} className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Input
          label="Name"
          value={form.name}
          onChange={(v) => setForm({ ...form, name: v })}
        />
        <Input
          label="Generic"
          value={form.generic}
          onChange={(v) => setForm({ ...form, generic: v })}
        />
        <Input
          label="Batch"
          value={form.batch}
          onChange={(v) => setForm({ ...form, batch: v })}
        />
        <Input
          label="Expiry"
          value={form.expiry}
          onChange={(v) => setForm({ ...form, expiry: v })}
          placeholder="MM/YY"
        />
        <Input
          label="MRP"
          type="number"
          value={form.mrp}
          onChange={(v) => setForm({ ...form, mrp: parseFloat(v) })}
        />
        <Input
          label="Qty (Strips)"
          type="number"
          value={form.qty}
          onChange={(v) => setForm({ ...form, qty: parseInt(v) })}
        />
        <button
          type="submit"
          className="md:col-span-3 py-4 bg-purple-600 rounded-xl font-black text-white hover:bg-purple-700 transition-all uppercase mt-4 shadow-lg shadow-purple-900/20"
        >
          Add Stock to Database
        </button>
      </form>
    </div>
  );
}

function Dashboard({ inventory, sales, customers }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <MetricCard
          label="Revenue"
          value={`₹${sales.reduce((a, b) => a + (b.grand || 0), 0).toFixed(0)}`}
          icon={<ShoppingCart />}
          color="text-purple-400"
        />
        <MetricCard
          label="Products"
          value={inventory.length}
          icon={<Database />}
          color="text-blue-400"
        />
        <MetricCard
          label="Customers"
          value={customers.length}
          icon={<Users />}
          color="text-orange-400"
        />
        <MetricCard
          label="GST Collected"
          value={`₹${sales.reduce((a, b) => a + (b.gst || 0), 0).toFixed(0)}`}
          icon={<FileText />}
          color="text-emerald-400"
        />
      </div>

      <div className="bg-[#1e293b] p-6 rounded-3xl border border-slate-800 flex items-center justify-center min-h-[150px] relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-purple-500/5 to-transparent"></div>
        <div className="text-center z-10">
          <Sparkles className="text-purple-500 mx-auto mb-2" size={32} />
          <h3 className="text-lg font-black uppercase tracking-tighter">
            Enterprise Intelligence Active
          </h3>
          <p className="text-[10px] text-slate-500 font-bold uppercase mt-1">
            Pharmacy Management System v2.0
          </p>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ label, value, icon, color }) {
  return (
    <div className="bg-[#1e293b] p-5 rounded-2xl border border-slate-800 shadow-xl relative overflow-hidden group">
      <div
        className={`absolute -right-2 -bottom-2 opacity-5 ${color} group-hover:scale-110 transition-transform`}
      >
        {React.cloneElement(icon, { size: 60 })}
      </div>
      <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">
        {label}
      </p>
      <h2 className={`text-2xl font-black ${color} tracking-tighter`}>
        {value}
      </h2>
    </div>
  );
}

function Reports({ sales }) {
  return (
    <div className="space-y-4">
      <div className="bg-[#1e293b] p-6 rounded-2xl border border-slate-800 flex justify-between items-center shadow-lg">
        <h2 className="text-xl font-black uppercase tracking-tighter">
          Sales Reports
        </h2>
        <button className="flex items-center gap-2 bg-emerald-500/10 text-emerald-400 px-4 py-2 rounded-lg text-[10px] font-black border border-emerald-500/20 uppercase transition-colors hover:bg-emerald-500/20">
          <Download size={16} /> Export CSV
        </button>
      </div>
      <div className="bg-[#1e293b] rounded-2xl border border-slate-800 overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-slate-800 text-[10px] font-black uppercase text-slate-500 tracking-widest">
            <tr>
              <th className="p-4 text-left">Invoice</th>
              <th className="p-4 text-left">Customer</th>
              <th className="p-4 text-right">Taxable</th>
              <th className="p-4 text-right">GST</th>
              <th className="p-4 text-right">Grand Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {sales.map((s) => (
              <tr
                key={s.id}
                className="hover:bg-slate-800/10 transition-colors"
              >
                <td className="p-4 font-mono text-purple-400 font-bold">
                  {s.invoiceNo}
                </td>
                <td className="p-4 text-white font-bold uppercase">
                  {s.patientName || "Counter Sale"}
                </td>
                <td className="p-4 text-right text-slate-400">
                  ₹{(s.subtotal - s.gst).toFixed(2)}
                </td>
                <td className="p-4 text-right text-slate-500">
                  ₹{s.gst.toFixed(2)}
                </td>
                <td className="p-4 text-right font-black text-white">
                  ₹{s.grand.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PrintInvoice({ cart, info, totals, pharmacy }) {
  return (
    <div className="p-10 text-black bg-white min-h-[210mm] w-[148mm] mx-auto font-sans">
      <div className="text-center border-b-2 border-black pb-4 mb-4">
        <h1 className="text-2xl font-black uppercase">{pharmacy.name}</h1>
        <p className="text-[9px] font-bold">{pharmacy.address}</p>
        <p className="text-[9px] font-bold">
          GSTIN: {pharmacy.gstin} | PH: {pharmacy.phone}
        </p>
      </div>

      <div className="grid grid-cols-2 text-[9px] gap-2 mb-4 p-2 border border-black">
        <div className="uppercase">
          Patient: {info.patientName || "Cash Sale"}
          <br />
          Mob: {info.mobile}
        </div>
        <div className="text-right">
          INV: #INV-{Date.now().toString().slice(-6)}
          <br />
          Date: {new Date().toLocaleDateString()}
        </div>
      </div>

      <table className="w-full text-[9px] mb-4">
        <thead>
          <tr className="border-y border-black uppercase font-bold text-[8px]">
            <th className="py-1 text-left">Medicine</th>
            <th className="py-1 text-center">Batch</th>
            <th className="py-1 text-center">Qty</th>
            <th className="py-1 text-right">Price</th>
            <th className="py-1 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {cart.map((item, i) => (
            <tr key={i}>
              <td className="py-1 uppercase font-bold">{item.name}</td>
              <td className="py-1 text-center">{item.batch}</td>
              <td className="py-1 text-center">{item.qty}</td>
              <td className="py-1 text-right">{item.mrp.toFixed(2)}</td>
              <td className="py-1 text-right font-bold">
                ₹
                {(
                  (item.type === "Tablet"
                    ? item.mrp / item.unitsPerStrip
                    : item.mrp) * item.qty
                ).toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="border border-black p-3 grid grid-cols-2">
        <div className="text-[8px] space-y-1">
          <p>Taxable: ₹{(totals.subtotal - totals.gst).toFixed(2)}</p>
          <p>GST: ₹{totals.gst.toFixed(2)}</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-black">
            Total: ₹{totals.grand.toFixed(2)}
          </p>
          <p className="text-[8px] mt-4 uppercase font-bold">
            Authorized Signatory
          </p>
        </div>
      </div>
    </div>
  );
}
