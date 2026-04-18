"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import {
  Cpu,
  Upload,
  Download,
  Trash2,
  Search,
  RefreshCw,
  ChevronDown,
  X,
  Tag,
  Pencil,
} from "lucide-react";
import { cn, formatBytes, formatDate } from "@/lib/utils";

interface Firmware {
  id: string;
  modelName: string;
  version: string;
  description: string | null;
  productCategory: string | null;
  originalName: string;
  size: number;
  status: "DRAFT" | "RELEASED" | "EOL";
  createdAt: string;
  updatedAt: string;
  uploadedBy: { name: string };
}

interface CategoryOption {
  id: string;
  name: string;
}

const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  RELEASED: "Released",
  EOL: "End of Life",
};

const STATUS_COLORS: Record<string, string> = {
  DRAFT: "bg-yellow-100 text-yellow-700 border-yellow-200",
  RELEASED: "bg-green-100 text-green-700 border-green-200",
  EOL: "bg-gray-100 text-gray-600 border-gray-200",
};

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full border",
        STATUS_COLORS[status] || "bg-gray-100 text-gray-600"
      )}
    >
      {STATUS_LABELS[status] || status}
    </span>
  );
}

function UploadModal({
  onClose,
  onSuccess,
  categories,
}: {
  onClose: () => void;
  onSuccess: () => void;
  categories: CategoryOption[];
}) {
  const [form, setForm] = useState({
    modelName: "",
    version: "",
    description: "",
    productCategory: "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) { setError("Please select a file"); return; }
    if (!form.modelName || !form.version) { setError("Model name and version are required"); return; }

    setUploading(true);
    setError("");

    const formData = new FormData();
    formData.append("file", file);
    formData.append("modelName", form.modelName);
    formData.append("version", form.version);
    formData.append("description", form.description);
    formData.append("productCategory", form.productCategory);

    const res = await fetch("/api/firmware", { method: "POST", body: formData });
    if (res.ok) {
      onSuccess();
      onClose();
    } else {
      try {
        const err = await res.json();
        setError(err.error || "Upload failed");
      } catch {
        setError(`Upload failed (${res.status})`);
      }
    }
    setUploading(false);
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-semibold text-gray-900">Upload Firmware</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-100">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Model Name <span className="text-red-500">*</span>
            </label>
            <input
              value={form.modelName}
              onChange={(e) => setForm({ ...form, modelName: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g. XR-2000"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Version <span className="text-red-500">*</span>
            </label>
            <input
              value={form.version}
              onChange={(e) => setForm({ ...form, version: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g. v1.2.3"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Product Category
            </label>
            <select
              value={form.productCategory}
              onChange={(e) => setForm({ ...form, productCategory: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700"
            >
              <option value="">— Select category (optional) —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              placeholder="Release notes (optional)"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Firmware File <span className="text-red-500">*</span>
            </label>
            <div
              className={cn(
                "border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:border-blue-400 transition-colors",
                file ? "border-blue-400 bg-blue-50" : "border-gray-300"
              )}
              onClick={() => document.getElementById("fw-file-input")?.click()}
            >
              <input
                id="fw-file-input"
                type="file"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
              {file ? (
                <div className="text-sm text-blue-700">
                  <p className="font-medium">{file.name}</p>
                  <p className="text-xs text-blue-500">{formatBytes(file.size)}</p>
                </div>
              ) : (
                <div className="text-sm text-gray-500">
                  <Upload className="w-6 h-6 mx-auto mb-1 text-gray-400" />
                  <p>Click to select file</p>
                </div>
              )}
            </div>
          </div>

          {error && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="px-4 py-2 text-sm text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {uploading ? "Uploading..." : "Upload"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditFirmwareModal({
  firmware,
  categories,
  onClose,
  onSuccess,
}: {
  firmware: Firmware;
  categories: CategoryOption[];
  onClose: () => void;
  onSuccess: (updated: Firmware) => void;
}) {
  const [form, setForm] = useState({
    modelName: firmware.modelName,
    version: firmware.version,
    productCategory: firmware.productCategory || "",
    description: firmware.description || "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.modelName.trim() || !form.version.trim()) {
      setError("Model name and version are required");
      return;
    }
    setSaving(true);
    setError("");
    const res = await fetch(`/api/firmware/${firmware.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        modelName: form.modelName.trim(),
        version: form.version.trim(),
        productCategory: form.productCategory || null,
        description: form.description.trim() || null,
      }),
    });
    if (res.ok) {
      const updated = await res.json();
      onSuccess({ ...firmware, ...updated });
      onClose();
    } else {
      const err = await res.json().catch(() => ({}));
      setError(err.error || "Update failed");
    }
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-semibold text-gray-900">Edit Firmware</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-100">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Model Name <span className="text-red-500">*</span>
            </label>
            <input
              value={form.modelName}
              onChange={(e) => setForm({ ...form, modelName: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g. XR-2000"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Version <span className="text-red-500">*</span>
            </label>
            <input
              value={form.version}
              onChange={(e) => setForm({ ...form, version: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g. v1.2.3"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Product Category</label>
            <select
              value={form.productCategory}
              onChange={(e) => setForm({ ...form, productCategory: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700"
            >
              <option value="">— No category —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              placeholder="Release notes (optional)"
            />
          </div>
          {error && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</div>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50">
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function StatusDropdown({
  id,
  current,
  onChange,
}: {
  id: string;
  current: string;
  onChange: (status: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const statuses = ["DRAFT", "RELEASED", "EOL"];

  function handleOpen() {
    if (!open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setPos({ top: rect.bottom + 4, left: rect.left });
    }
    setOpen(!open);
  }

  return (
    <div>
      <button
        ref={btnRef}
        onClick={handleOpen}
        className={cn(
          "inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full border cursor-pointer",
          STATUS_COLORS[current]
        )}
      >
        {STATUS_LABELS[current]}
        <ChevronDown className="w-3 h-3" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div
            className="fixed bg-white border border-gray-200 rounded-lg shadow-lg z-20 py-1 min-w-[100px]"
            style={{ top: pos.top, left: pos.left }}
          >
            {statuses.map((s) => (
              <button
                key={s}
                onClick={() => {
                  onChange(s);
                  setOpen(false);
                }}
                className={cn(
                  "w-full text-left px-3 py-1.5 text-xs hover:bg-gray-50",
                  s === current && "font-medium"
                )}
              >
                {STATUS_LABELS[s]}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Firmware Table ─────────────────────────────────────────────────────────

function FirmwareTable({
  firmwares,
  canManage,
  onStatusChange,
  onDelete,
  onEdit,
}: {
  firmwares: Firmware[];
  canManage: boolean;
  onStatusChange: (id: string, status: string) => void;
  onDelete: (id: string) => void;
  onEdit: (fw: Firmware) => void;
}) {
  return (
    <table className="min-w-full divide-y divide-gray-200">
      <thead className="bg-gray-50">
        <tr>
          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">File Name</th>
          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Model</th>
          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Version</th>
          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Uploaded By</th>
          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Updated</th>
          <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
        </tr>
      </thead>
      <tbody className="bg-white divide-y divide-gray-200">
        {firmwares.map((fw) => (
          <tr key={fw.id} className="hover:bg-gray-50">
            <td className="px-4 py-3">
              <div className="text-sm text-gray-700 truncate max-w-[180px]">{fw.originalName}</div>
              <div className="text-xs text-gray-400">{formatBytes(fw.size)}</div>
            </td>
            <td className="px-4 py-3 text-sm text-gray-500">
              {fw.productCategory ? (
                <span className="inline-flex items-center gap-1">
                  <Tag className="w-3 h-3 text-gray-400" />{fw.productCategory}
                </span>
              ) : <span className="text-gray-300">—</span>}
            </td>
            <td className="px-4 py-3 text-sm font-medium text-gray-900">{fw.modelName}</td>
            <td className="px-4 py-3 text-sm text-gray-700 font-mono">{fw.version}</td>
            <td className="px-4 py-3">
              {fw.description ? (
                <div className="text-sm text-gray-500 truncate max-w-[200px]">{fw.description}</div>
              ) : <span className="text-sm text-gray-300">—</span>}
            </td>
            <td className="px-4 py-3">
              {canManage ? (
                <StatusDropdown id={fw.id} current={fw.status} onChange={(s) => onStatusChange(fw.id, s)} />
              ) : (
                <StatusBadge status={fw.status} />
              )}
            </td>
            <td className="px-4 py-3 text-sm text-gray-500">{fw.uploadedBy.name}</td>
            <td className="px-4 py-3 text-sm text-gray-500">{formatDate(fw.updatedAt)}</td>
            <td className="px-4 py-3 text-right">
              <div className="flex items-center justify-end gap-1">
                {canManage && (
                  <button
                    onClick={() => onEdit(fw)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs text-gray-600 hover:bg-gray-100 rounded"
                  >
                    <Pencil className="w-3 h-3" />Edit
                  </button>
                )}
                <a
                  href={`/api/firmware/download/${fw.id}`}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded"
                >
                  <Download className="w-3 h-3" />Download
                </a>
                {canManage && (
                  <button
                    onClick={() => onDelete(fw.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs text-red-600 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-3 h-3" />Delete
                  </button>
                )}
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ─── Main Page ──────────────────────────────────────────────────────────────

export default function FirmwarePage() {
  const { data: session } = useSession();
  const [canManage, setCanManage] = useState(false);
  const [permLoaded, setPermLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/users/me/firmware-permission")
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data) setCanManage(data.hasFirmwareManage);
        setPermLoaded(true);
      });
  }, [session?.user?.id]);

  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [firmwares, setFirmwares] = useState<Firmware[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [editingFirmware, setEditingFirmware] = useState<Firmware | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  // Load product categories for dropdowns
  useEffect(() => {
    fetch("/api/product-categories")
      .then((r) => r.ok ? r.json() : [])
      .then(setCategories);
  }, []);

  const loadFirmware = useCallback(async (params?: URLSearchParams) => {
    setLoading(true);
    setHasSearched(true);
    const p = params || new URLSearchParams();
    if (!params) {
      if (query) p.set("q", query);
      if (categoryFilter) p.set("category", categoryFilter);
      if (statusFilter) p.set("status", statusFilter);
    }

    const res = await fetch(`/api/firmware?${p}`);
    if (res.ok) setFirmwares(await res.json());
    setLoading(false);
  }, [query, categoryFilter, statusFilter]);

  // Manager: auto-load all firmware on mount
  useEffect(() => {
    if (permLoaded && canManage) {
      loadFirmware(new URLSearchParams());
    }
  }, [permLoaded, canManage]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleSearch() {
    // Regular user: empty search clears results
    if (!canManage && !query.trim()) {
      setHasSearched(false);
      setFirmwares([]);
      return;
    }
    // Manager: empty search reloads all
    loadFirmware();
  }

  async function handleStatusChange(id: string, status: string) {
    const res = await fetch(`/api/firmware/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setFirmwares((prev) =>
        prev.map((f) => (f.id === id ? { ...f, status: status as any } : f))
      );
    } else {
      alert("Status update failed");
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this firmware?")) return;
    const res = await fetch(`/api/firmware/${id}`, { method: "DELETE" });
    if (res.ok) {
      setFirmwares((prev) => prev.filter((f) => f.id !== id));
    } else {
      alert("Delete failed");
    }
  }

  // Sort firmware by category (alphabetical), then by updatedAt (newest first)
  // Uncategorized items go to the bottom
  function sortedFirmwares(items: Firmware[]) {
    return [...items].sort((a, b) => {
      const catA = a.productCategory || "\uffff";
      const catB = b.productCategory || "\uffff";
      if (catA !== catB) return catA.localeCompare(catB);
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="h-14 border-b border-gray-200 bg-white px-6 flex items-center justify-between flex-shrink-0">
        <h1 className="text-base font-semibold text-gray-900">Firmware Management</h1>
        <div className="flex items-center gap-2">
          {canManage && (
            <button
              onClick={() => setShowUpload(true)}
              className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700"
            >
              <Upload className="w-4 h-4" />
              Upload Firmware
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="px-6 py-3 bg-white border-b border-gray-200 flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[160px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="Search model name..."
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        {canManage && (
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
        )}
        <button
          onClick={handleSearch}
          className="px-3 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700"
        >
          Search
        </button>
        {canManage && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700"
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="RELEASED">Released</option>
            <option value="EOL">End of Life</option>
          </select>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-6">
        {loading ? (
          <div className="flex items-center justify-center h-full text-gray-400">
            <RefreshCw className="w-5 h-5 animate-spin mr-2" />
            <span className="text-sm">Loading...</span>
          </div>
        ) : !hasSearched ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400">
            <Search className="w-12 h-12 mb-3 text-gray-300" />
            <p className="text-sm">Enter a model name to search</p>
          </div>
        ) : firmwares.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400">
            <Cpu className="w-12 h-12 mb-3 text-gray-300" />
            <p className="text-sm">
              {query ? `No firmware found matching "${query}"` : "No firmware data"}
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <FirmwareTable
              firmwares={canManage ? sortedFirmwares(firmwares) : firmwares}
              canManage={canManage}
              onStatusChange={handleStatusChange}
              onDelete={handleDelete}
              onEdit={setEditingFirmware}
            />
          </div>
        )}
      </div>

      {showUpload && (
        <UploadModal
          onClose={() => setShowUpload(false)}
          onSuccess={() => loadFirmware(canManage ? new URLSearchParams() : undefined)}
          categories={categories}
        />
      )}
      {editingFirmware && (
        <EditFirmwareModal
          firmware={editingFirmware}
          categories={categories}
          onClose={() => setEditingFirmware(null)}
          onSuccess={(updated) => {
            setFirmwares((prev) => prev.map((f) => f.id === updated.id ? { ...f, ...updated } : f));
          }}
        />
      )}
    </div>
  );
}
