"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Users, FolderOpen, Cpu, Plus, Trash2, Pencil, Tag,
  ChevronRight, ChevronDown, Folder, FolderOpen as FolderOpenIcon,
  Shield, ShieldCheck, X, Search, Building2, Layers, Check,
  Globe, Save,
} from "lucide-react";
import { cn, formatDate } from "@/lib/utils";

// ─── Types ───────────────────────────────────────────────────────────────────

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  company: string | null;
  department: string | null;
  createdAt: string;
  firmwarePermission: { id: string; canManage: boolean } | null;
}

interface FolderNode {
  id: string;
  name: string;
  parentId: string | null;
  children?: FolderNode[];
}

interface FolderPermission {
  id: string;
  userId: string;
  canUpload: boolean;
  canDownload: boolean;
  canDelete: boolean;
  user: { id: string; name: string; email: string };
}

interface ProductCategory {
  id: string;
  name: string;
  createdAt: string;
}

type Tab = "users" | "folder-permissions" | "firmware-permissions" | "product-categories" | "system";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function buildTree(folders: FolderNode[]): FolderNode[] {
  const map = new Map<string, FolderNode>();
  const roots: FolderNode[] = [];
  folders.forEach((f) => map.set(f.id, { ...f, children: [] }));
  map.forEach((folder) => {
    if (folder.parentId) {
      const parent = map.get(folder.parentId);
      if (parent) parent.children!.push(folder);
      else roots.push(folder);
    } else roots.push(folder);
  });
  return roots;
}

function matchesSearch(query: string, ...fields: (string | null | undefined)[]): boolean {
  if (!query.trim()) return true;
  const q = query.trim().toLowerCase();
  return fields.some((f) => f?.toLowerCase().includes(q));
}

// ─── Search Input ─────────────────────────────────────────────────────────────

function SearchInput({ value, onChange, placeholder = "Search..." }: {
  value: string; onChange: (v: string) => void; placeholder?: string;
}) {
  return (
    <div className="relative">
      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pl-8 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm w-52 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
      />
      {value && (
        <button onClick={() => onChange("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}

// ─── Create User Modal ────────────────────────────────────────────────────────

function CreateUserModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "USER", company: "", department: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) { onSuccess(); onClose(); }
    else {
      const err = await res.json().catch(() => ({}));
      setError(err.error || "Create failed");
    }
    setLoading(false);
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-semibold text-gray-900">Create User</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-100"><X className="w-4 h-4 text-gray-500" /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {[
            { key: "name",     label: "Name",       type: "text",     placeholder: "Full name",              required: true  },
            { key: "email",    label: "Email",      type: "email",    placeholder: "user@example.com",       required: true  },
            { key: "password", label: "Password",   type: "password", placeholder: "At least 6 characters",  required: true  },
            { key: "company",  label: "Company",    type: "text",     placeholder: "Company (optional)",     required: false },
            { key: "department",label:"Department",  type: "text",     placeholder: "Department (optional)",  required: false },
          ].map(({ key, label, type, placeholder, required }) => (
            <div key={key}>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {label} {required && <span className="text-red-500">*</span>}
              </label>
              <input
                type={type} value={(form as any)[key]} required={required}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={placeholder}
              />
            </div>
          ))}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="USER">User</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
          {error && <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</div>}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={loading} className="px-4 py-2 text-sm text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50">
              {loading ? "Creating..." : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Edit User Modal ─────────────────────────────────────────────────────────

function EditUserModal({ user, onClose, onSuccess }: { user: User; onClose: () => void; onSuccess: () => void }) {
  const [form, setForm] = useState({
    name: user.name, email: user.email, password: "",
    role: user.role, company: user.company || "", department: user.department || "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const body: any = {
      name: form.name, email: form.email, role: form.role,
      company: form.company, department: form.department,
    };
    if (form.password) body.password = form.password;
    const res = await fetch(`/api/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) { onSuccess(); onClose(); }
    else {
      const err = await res.json().catch(() => ({}));
      setError(err.error || "Update failed");
    }
    setLoading(false);
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-semibold text-gray-900">Edit User</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-100"><X className="w-4 h-4 text-gray-500" /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {[
            { key: "name",     label: "Name",       type: "text",     placeholder: "Full name",                        required: true  },
            { key: "email",    label: "Email",      type: "email",    placeholder: "user@example.com",                 required: true  },
            { key: "password", label: "Password",   type: "password", placeholder: "Leave blank to keep unchanged",    required: false },
            { key: "company",  label: "Company",    type: "text",     placeholder: "Company (optional)",               required: false },
            { key: "department",label:"Department",  type: "text",     placeholder: "Department (optional)",            required: false },
          ].map(({ key, label, type, placeholder, required }) => (
            <div key={key}>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {label} {required && <span className="text-red-500">*</span>}
              </label>
              <input
                type={type} value={(form as any)[key]} required={required}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={placeholder}
              />
            </div>
          ))}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="USER">User</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
          {error && <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</div>}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={loading} className="px-4 py-2 text-sm text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50">
              {loading ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Folder Tree Item ─────────────────────────────────────────────────────────

function FolderTreeItem({
  folder, depth, selectedId, onSelect,
}: {
  folder: FolderNode; depth: number; selectedId: string | null; onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(depth < 1);
  const hasChildren = (folder.children?.length ?? 0) > 0;
  const isSelected = selectedId === folder.id;

  return (
    <div>
      <div
        className={cn(
          "flex items-center gap-1 py-1.5 pr-2 rounded-md cursor-pointer group hover:bg-gray-100 text-sm",
          isSelected && "bg-blue-50 text-blue-700 hover:bg-blue-50"
        )}
        style={{ paddingLeft: `${8 + depth * 16}px` }}
        onClick={() => onSelect(folder.id)}
      >
        <button onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
          className="w-4 h-4 flex items-center justify-center text-gray-400 flex-shrink-0">
          {hasChildren ? (open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />) : <span className="w-3" />}
        </button>
        {isSelected
          ? <FolderOpenIcon className="w-4 h-4 flex-shrink-0 text-blue-500" />
          : <Folder className="w-4 h-4 flex-shrink-0 text-gray-400" />}
        <span className="flex-1 truncate">{folder.name}</span>
        {hasChildren && <span className="text-xs text-gray-400">{folder.children!.length}</span>}
      </div>
      {open && hasChildren && folder.children!.map((child) => (
        <FolderTreeItem key={child.id} folder={child} depth={depth + 1} selectedId={selectedId} onSelect={onSelect} />
      ))}
    </div>
  );
}

// ─── Folder Permissions Tab ───────────────────────────────────────────────────

function FolderPermissionsTab({ folders, users }: { folders: FolderNode[]; users: User[] }) {
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<FolderPermission[]>([]);
  const [addUserId, setAddUserId] = useState("");
  const [addPerms, setAddPerms] = useState({ canUpload: false, canDownload: true, canDelete: false });
  const [saving, setSaving] = useState(false);
  const [permSearch, setPermSearch] = useState("");

  const treeData = buildTree(folders);
  const selectedFolder = folders.find((f) => f.id === selectedFolderId);

  const loadPermissions = useCallback(async (folderId: string) => {
    const res = await fetch(`/api/folders/${folderId}/permissions`);
    if (res.ok) setPermissions(await res.json());
  }, []);

  useEffect(() => {
    if (selectedFolderId) loadPermissions(selectedFolderId);
    else setPermissions([]);
  }, [selectedFolderId, loadPermissions]);

  async function handleAdd() {
    if (!addUserId || !selectedFolderId) return;
    setSaving(true);
    const res = await fetch(`/api/folders/${selectedFolderId}/permissions`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: addUserId, ...addPerms, cascade: true }),
    });
    if (res.ok) {
      setAddUserId("");
      await loadPermissions(selectedFolderId);
    }
    setSaving(false);
  }

  async function handleUpdatePerm(userId: string, field: "canUpload" | "canDownload" | "canDelete", value: boolean) {
    if (!selectedFolderId) return;
    const perm = permissions.find((p) => p.userId === userId);
    if (!perm) return;
    const updated = { canUpload: perm.canUpload, canDownload: perm.canDownload, canDelete: perm.canDelete, [field]: value };
    await fetch(`/api/folders/${selectedFolderId}/permissions`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, ...updated, cascade: false }),
    });
    setPermissions((prev) => prev.map((p) => p.userId === userId ? { ...p, [field]: value } : p));
  }

  async function handleRemove(userId: string) {
    if (!selectedFolderId) return;
    await fetch(`/api/folders/${selectedFolderId}/permissions?userId=${userId}&cascade=true`, { method: "DELETE" });
    setPermissions((prev) => prev.filter((p) => p.userId !== userId));
  }

  const permittedUserIds = new Set(permissions.map((p) => p.userId));
  const availableUsers = users.filter((u) => u.role !== "ADMIN" && !permittedUserIds.has(u.id));

  const filteredPermissions = permissions.filter((p) =>
    matchesSearch(permSearch, p.user.name, p.user.email)
  );

  return (
    <div className="flex gap-4 h-full">
      {/* Folder Tree */}
      <div className="w-56 flex-shrink-0 bg-white border border-gray-200 rounded-lg overflow-hidden flex flex-col">
        <div className="px-3 py-2 border-b border-gray-200 bg-gray-50">
          <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider">Folders</p>
        </div>
        <div className="flex-1 overflow-auto p-2">
          {treeData.length === 0
            ? <p className="text-xs text-gray-400 text-center py-4">No folders</p>
            : treeData.map((f) => <FolderTreeItem key={f.id} folder={f} depth={0} selectedId={selectedFolderId} onSelect={setSelectedFolderId} />)}
        </div>
      </div>

      {/* Permission Panel */}
      <div className="flex-1 bg-white border border-gray-200 rounded-lg overflow-hidden flex flex-col">
        {!selectedFolderId ? (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
            <FolderOpen className="w-10 h-10 mb-2 text-gray-300" />
            <p className="text-sm">Select a folder from the left</p>
            <p className="text-xs mt-1">Click a folder to manage its access permissions</p>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50 flex items-center gap-2">
              <FolderOpenIcon className="w-4 h-4 text-blue-500" />
              <span className="text-sm font-semibold text-gray-800">{selectedFolder?.name}</span>
              <span className="text-xs text-gray-400 ml-1">— Permissions will cascade to all sub-folders</span>
            </div>

            {/* Add User */}
            <div className="px-4 py-3 border-b border-gray-100 bg-blue-50/50">
              <p className="text-xs font-medium text-gray-600 mb-2">Grant User Access</p>
              <div className="flex items-center gap-2 flex-wrap">
                <select value={addUserId} onChange={(e) => setAddUserId(e.target.value)}
                  className="flex-1 min-w-[180px] px-2 py-1.5 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="">— Select user —</option>
                  {availableUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                      {(u.company || u.department) ? ` (${[u.company, u.department].filter(Boolean).join(" · ")})` : ` (${u.email})`}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-3">
                  {(["canUpload", "canDownload", "canDelete"] as const).map((key) => (
                    <label key={key} className="flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer select-none">
                      <input type="checkbox" checked={addPerms[key]}
                        onChange={(e) => setAddPerms({ ...addPerms, [key]: e.target.checked })}
                        className="w-3.5 h-3.5 rounded cursor-pointer" />
                      {key === "canUpload" ? "Upload" : key === "canDownload" ? "Download" : "Delete"}
                    </label>
                  ))}
                </div>
                <button onClick={handleAdd} disabled={!addUserId || saving}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50">
                  <Plus className="w-3.5 h-3.5" />
                  {saving ? "Saving..." : "Grant"}
                </button>
              </div>
            </div>

            {/* Search + Permission List */}
            {permissions.length > 0 && (
              <div className="px-4 py-2 border-b border-gray-100 flex items-center gap-2">
                <SearchInput value={permSearch} onChange={setPermSearch} placeholder="Search authorized users..." />
                {permSearch && (
                  <span className="text-xs text-gray-400">
                    Showing {filteredPermissions.length} / {permissions.length}
                  </span>
                )}
              </div>
            )}

            <div className="flex-1 overflow-auto">
              {permissions.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-gray-400 py-8">
                  <Shield className="w-8 h-8 mb-2 text-gray-300" />
                  <p className="text-sm">No authorized users for this folder</p>
                </div>
              ) : filteredPermissions.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-gray-400 py-8">
                  <Search className="w-6 h-6 mb-2 text-gray-300" />
                  <p className="text-sm">No matching users</p>
                </div>
              ) : (
                <table className="min-w-full">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                      <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">User</th>
                      <th className="px-4 py-2.5 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Upload</th>
                      <th className="px-4 py-2.5 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Download</th>
                      <th className="px-4 py-2.5 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Delete</th>
                      <th className="px-4 py-2.5 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredPermissions.map((perm) => (
                      <tr key={perm.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <div className="text-sm font-medium text-gray-900">{perm.user.name}</div>
                          <div className="text-xs text-gray-400">{perm.user.email}</div>
                        </td>
                        {(["canUpload", "canDownload", "canDelete"] as const).map((field) => (
                          <td key={field} className="px-4 py-3 text-center">
                            <input type="checkbox" checked={perm[field]}
                              onChange={(e) => handleUpdatePerm(perm.userId, field, e.target.checked)}
                              className="w-4 h-4 rounded cursor-pointer accent-blue-600" />
                          </td>
                        ))}
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => handleRemove(perm.userId)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs text-red-600 hover:bg-red-50 rounded-md">
                            <Trash2 className="w-3 h-3" />Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Firmware Permissions Tab ─────────────────────────────────────────────────

function FirmwarePermissionsTab({ users, onReload }: { users: User[]; onReload: () => void }) {
  const [addUserId, setAddUserId] = useState("");
  const [addLevel, setAddLevel] = useState<"view" | "manage">("view");
  const [saving, setSaving] = useState(false);
  const [grantedSearch, setGrantedSearch] = useState("");
  // Local overrides for optimistic UI updates
  const [localOverrides, setLocalOverrides] = useState<Map<string, boolean | null>>(new Map());

  const grantedUsers = users
    .filter((u) => u.role !== "ADMIN" && !!u.firmwarePermission)
    .map((u) => {
      const override = localOverrides.get(u.id);
      if (override === undefined) return u;
      if (override === null) return null; // removed
      return { ...u, firmwarePermission: { ...u.firmwarePermission!, canManage: override } };
    })
    .filter((u): u is User => u !== null);

  const availableUsers = users.filter((u) => u.role !== "ADMIN" && !u.firmwarePermission && !localOverrides.has(u.id));

  const filteredGranted = grantedUsers.filter((u) =>
    matchesSearch(grantedSearch, u.name, u.email, u.company, u.department)
  );

  async function handleAdd() {
    if (!addUserId) return;
    setSaving(true);
    await fetch(`/api/users/${addUserId}/firmware-permission`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ canManage: addLevel === "manage" }),
    });
    setAddUserId("");
    setSaving(false);
    onReload();
  }

  function handleChangeLevel(userId: string, level: "view" | "manage") {
    // Optimistic: update UI immediately
    setLocalOverrides((prev) => new Map(prev).set(userId, level === "manage"));
    // Fire API in background
    fetch(`/api/users/${userId}/firmware-permission`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ canManage: level === "manage" }),
    });
  }

  function handleRemove(userId: string) {
    setLocalOverrides((prev) => new Map(prev).set(userId, null));
    fetch(`/api/users/${userId}/firmware-permission`, { method: "DELETE" }).then(() => onReload());
  }

  const levelConfig = {
    view:   { label: "View / Download", color: "bg-blue-100 text-blue-700",  icon: Shield },
    manage: { label: "Full Management", color: "bg-green-100 text-green-700", icon: ShieldCheck },
  };

  return (
    <div className="space-y-4">
      {/* Permission Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
        <p className="font-medium mb-1">Permission Levels</p>
        <ul className="space-y-0.5 text-xs text-blue-700">
          <li>• <strong>View / Download</strong>: Can search and download Released firmware</li>
          <li>• <strong>Full Management</strong>: Can upload, delete, and change status (Draft / Released / EOL)</li>
          <li>• Users not added here cannot see the Firmware module; Admins have all permissions by default</li>
        </ul>
      </div>

      {/* Add User */}
      <div className="bg-white border border-gray-200 rounded-lg p-3">
        <p className="text-xs font-medium text-gray-600 mb-2">Add User</p>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={addUserId}
            onChange={(e) => setAddUserId(e.target.value)}
            className="flex-1 min-w-[200px] px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">— Select user —</option>
            {availableUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
                {(u.company || u.department) ? ` (${[u.company, u.department].filter(Boolean).join(" · ")})` : ` (${u.email})`}
              </option>
            ))}
          </select>
          <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden flex-shrink-0">
            {(["view", "manage"] as const).map((l) => (
              <button
                key={l}
                onClick={() => setAddLevel(l)}
                className={cn(
                  "px-3 py-2 text-xs font-medium transition-colors border-r border-gray-200 last:border-r-0",
                  addLevel === l ? "bg-blue-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"
                )}
              >
                {l === "view" ? "View / Download" : "Full Management"}
              </button>
            ))}
          </div>
          <button
            onClick={handleAdd}
            disabled={!addUserId || saving}
            className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50 flex-shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {saving ? "Adding..." : "Add"}
          </button>
        </div>
        {availableUsers.length === 0 && (
          <p className="text-xs text-gray-400 mt-2">All users have been authorized</p>
        )}
      </div>

      {/* Authorized Users List */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        {grantedUsers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-gray-400">
            <Shield className="w-8 h-8 mb-2 text-gray-300" />
            <p className="text-sm">No authorized users</p>
            <p className="text-xs mt-1">Add users above to grant Firmware module access</p>
          </div>
        ) : (
          <>
            {/* Search bar */}
            <div className="px-4 py-2.5 border-b border-gray-100 flex items-center gap-2">
              <SearchInput value={grantedSearch} onChange={setGrantedSearch} placeholder="Search authorized users..." />
              {grantedSearch && (
                <span className="text-xs text-gray-400">
                  Showing {filteredGranted.length} / {grantedUsers.length}
                </span>
              )}
            </div>
            {filteredGranted.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-gray-400">
                <Search className="w-6 h-6 mb-2 text-gray-300" />
                <p className="text-sm">No matching users</p>
              </div>
            ) : (
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">User</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Company / Department</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Permission Level</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredGranted.map((user) => {
                    const level = user.firmwarePermission!.canManage ? "manage" : "view";
                    const { label, color, icon: Icon } = levelConfig[level];
                    return (
                      <tr key={user.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <div className="text-sm font-medium text-gray-900">{user.name}</div>
                          <div className="text-xs text-gray-400">{user.email}</div>
                        </td>
                        <td className="px-4 py-3">
                          {(user.company || user.department) ? (
                            <div className="flex flex-col gap-0.5">
                              {user.company && (
                                <span className="inline-flex items-center gap-1 text-xs text-gray-600">
                                  <Building2 className="w-3 h-3 text-gray-400" />{user.company}
                                </span>
                              )}
                              {user.department && (
                                <span className="inline-flex items-center gap-1 text-xs text-gray-600">
                                  <Layers className="w-3 h-3 text-gray-400" />{user.department}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-300">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full", color)}>
                            <Icon className="w-3 h-3" />{label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden">
                              {(["view", "manage"] as const).map((l) => (
                                <button
                                  key={l}
                                  onClick={() => handleChangeLevel(user.id, l)}
                                  className={cn(
                                    "px-2.5 py-1 text-xs font-medium transition-colors border-r border-gray-200 last:border-r-0",
                                    level === l ? "bg-blue-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"
                                  )}
                                >
                                  {l === "view" ? "View" : "Manage"}
                                </button>
                              ))}
                            </div>
                            <button
                              onClick={() => handleRemove(user.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs text-red-600 hover:bg-red-50 rounded-md"
                            >
                              <Trash2 className="w-3 h-3" />Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ─── Product Categories Tab ──────────────────────────────────────────────────

function ProductCategoriesTab() {
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [catSearch, setCatSearch] = useState("");

  const loadCategories = useCallback(async () => {
    const res = await fetch("/api/product-categories");
    if (res.ok) setCategories(await res.json());
  }, []);

  useEffect(() => { loadCategories(); }, [loadCategories]);

  async function handleAdd() {
    if (!newName.trim()) return;
    setAdding(true);
    const res = await fetch("/api/product-categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName.trim() }),
    });
    if (res.ok) {
      setNewName("");
      await loadCategories();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || "Create failed");
    }
    setAdding(false);
  }

  async function handleRename(id: string) {
    if (!editName.trim()) return;
    const res = await fetch(`/api/product-categories/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editName.trim() }),
    });
    if (res.ok) {
      setEditingId(null);
      await loadCategories();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || "Rename failed");
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete category "${name}"? Firmware using this category will have it cleared.`)) return;
    const res = await fetch(`/api/product-categories/${id}`, { method: "DELETE" });
    if (res.ok) await loadCategories();
    else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || "Delete failed");
    }
  }

  const filtered = categories.filter((c) => matchesSearch(catSearch, c.name));

  return (
    <div className="space-y-4">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
        <p className="font-medium mb-1">Product Categories</p>
        <ul className="space-y-0.5 text-xs text-blue-700">
          <li>• Categories are used to organize firmware by product line</li>
          <li>• Firmware managers can filter firmware by category</li>
          <li>• Renaming a category will update all firmware that references it</li>
          <li>• Deleting a category will clear it from associated firmware</li>
        </ul>
      </div>

      {/* Add Category */}
      <div className="bg-white border border-gray-200 rounded-lg p-3">
        <p className="text-xs font-medium text-gray-600 mb-2">Add Category</p>
        <div className="flex items-center gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            placeholder="Category name, e.g. Industrial Router"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            onClick={handleAdd}
            disabled={!newName.trim() || adding}
            className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50 flex-shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {adding ? "Adding..." : "Add"}
          </button>
        </div>
      </div>

      {/* Category List */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        {categories.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-gray-400">
            <Tag className="w-8 h-8 mb-2 text-gray-300" />
            <p className="text-sm">No categories defined</p>
            <p className="text-xs mt-1">Add categories above to organize firmware</p>
          </div>
        ) : (
          <>
            <div className="px-4 py-2.5 border-b border-gray-100 flex items-center gap-2">
              <SearchInput value={catSearch} onChange={setCatSearch} placeholder="Search categories..." />
              {catSearch && (
                <span className="text-xs text-gray-400">
                  Showing {filtered.length} / {categories.length}
                </span>
              )}
            </div>
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-sm text-gray-400">No matching categories</td>
                  </tr>
                ) : filtered.map((cat) => (
                  <tr key={cat.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      {editingId === cat.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            autoFocus
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleRename(cat.id);
                              if (e.key === "Escape") setEditingId(null);
                            }}
                            className="px-2 py-1 border border-blue-400 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                          <button onClick={() => handleRename(cat.id)} className="p-1 rounded hover:bg-green-100 text-green-600"><Check className="w-3.5 h-3.5" /></button>
                          <button onClick={() => setEditingId(null)} className="p-1 rounded hover:bg-gray-200 text-gray-400"><X className="w-3.5 h-3.5" /></button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <Tag className="w-3.5 h-3.5 text-gray-400" />
                          <span className="text-sm font-medium text-gray-900">{cat.name}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">{formatDate(cat.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      {editingId !== cat.id && (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => { setEditingId(cat.id); setEditName(cat.name); }}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded"
                          >
                            <Pencil className="w-3 h-3" />Edit
                          </button>
                          <button
                            onClick={() => handleDelete(cat.id, cat.name)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs text-red-600 hover:bg-red-50 rounded"
                          >
                            <Trash2 className="w-3 h-3" />Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  );
}

// ─── System Config Tab ──────────────────────────────────────────────────────

function SystemConfigTab() {
  const [config, setConfig] = useState({ siteProtocol: "http", siteDomain: "", sitePort: "3000" });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/system-config")
      .then((r) => r.ok ? r.json() : {})
      .then((data: Record<string, string>) => {
        setConfig({
          siteProtocol: data.siteProtocol || "http",
          siteDomain: data.siteDomain || "",
          sitePort: data.sitePort || "3000",
        });
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave() {
    setSaving(true);
    setSaved(false);
    const res = await fetch("/api/system-config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(config),
    });
    if (res.ok) {
      const data = await res.json();
      setConfig({
        siteProtocol: data.siteProtocol || "http",
        siteDomain: data.siteDomain || "",
        sitePort: data.sitePort || "3000",
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || "Save failed");
    }
    setSaving(false);
  }

  const previewUrl = config.siteDomain
    ? `${config.siteProtocol}://${config.siteDomain}${config.sitePort && config.sitePort !== "80" && config.sitePort !== "443" ? `:${config.sitePort}` : ""}`
    : "";

  if (loading) {
    return <div className="text-sm text-gray-400 py-8 text-center">Loading...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
        <p className="font-medium mb-1">Site URL Configuration</p>
        <ul className="space-y-0.5 text-xs text-blue-700">
          <li>• Configure the domain name or IP address for this system</li>
          <li>• This URL is used for authentication callbacks and system links</li>
          <li>• After saving, you need to restart the application for changes to take full effect</li>
          <li>• Make sure the domain/IP is accessible from client browsers</li>
        </ul>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-5 space-y-5">
        {/* Protocol */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Protocol</label>
          <select
            value={config.siteProtocol}
            onChange={(e) => setConfig({ ...config, siteProtocol: e.target.value })}
            className="w-full max-w-xs px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="http">HTTP</option>
            <option value="https">HTTPS</option>
          </select>
          <p className="mt-1 text-xs text-gray-400">Use HTTPS for production environments with SSL certificates</p>
        </div>

        {/* Domain / IP */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Domain Name / IP Address <span className="text-red-500">*</span>
          </label>
          <input
            value={config.siteDomain}
            onChange={(e) => setConfig({ ...config, siteDomain: e.target.value })}
            placeholder="e.g. example.com or 192.168.1.100"
            className="w-full max-w-md px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <p className="mt-1 text-xs text-gray-400">Enter your server&apos;s domain name or IP address (without protocol or port)</p>
        </div>

        {/* Port */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Port</label>
          <input
            value={config.sitePort}
            onChange={(e) => setConfig({ ...config, sitePort: e.target.value })}
            placeholder="e.g. 3000, 80, 443"
            className="w-full max-w-xs px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <p className="mt-1 text-xs text-gray-400">Default: 3000 for development, 80 for HTTP, 443 for HTTPS</p>
        </div>

        {/* URL Preview */}
        {previewUrl && (
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
            <p className="text-xs font-medium text-gray-500 mb-1">Site URL Preview</p>
            <p className="text-sm font-mono text-gray-800">{previewUrl}</p>
          </div>
        )}

        {/* Save */}
        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={handleSave}
            disabled={saving || !config.siteDomain.trim()}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Configuration"}
          </button>
          {saved && (
            <span className="flex items-center gap-1 text-sm text-green-600">
              <Check className="w-4 h-4" /> Saved successfully
            </span>
          )}
        </div>
      </div>

      {/* Environment Variable Reference */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
        <p className="font-medium mb-1">Environment Variable</p>
        <p className="text-xs text-amber-700 mb-2">
          The <code className="bg-amber-100 px-1 py-0.5 rounded">NEXTAUTH_URL</code> in your <code className="bg-amber-100 px-1 py-0.5 rounded">.env</code> file should match the URL configured above for authentication to work correctly.
        </p>
        {previewUrl && (
          <div className="bg-amber-100/50 rounded px-2 py-1.5 font-mono text-xs text-amber-900">
            NEXTAUTH_URL=&quot;{previewUrl}&quot;
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("users");
  const [users, setUsers] = useState<User[]>([]);
  const [folders, setFolders] = useState<FolderNode[]>([]);
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [loadError, setLoadError] = useState("");
  const [userSearch, setUserSearch] = useState("");

  const isAdmin = session?.user?.role === "ADMIN";

  useEffect(() => {
    if (status === "loading") return;
    if (!session || !isAdmin) router.push("/files");
  }, [session, status, isAdmin, router]);

  const loadUsers = useCallback(async () => {
    if (!isAdmin) return;
    const res = await fetch("/api/users");
    if (res.ok) {
      setUsers(await res.json());
      setLoadError("");
    } else {
      const err = await res.json().catch(() => ({}));
      setLoadError(`Failed to load users (${res.status}): ${err.error || "Unknown error"}`);
    }
  }, [isAdmin]);

  const loadFolders = useCallback(async () => {
    const res = await fetch("/api/folders");
    if (res.ok) setFolders(await res.json());
  }, []);

  useEffect(() => {
    if (isAdmin) { loadUsers(); loadFolders(); }
  }, [isAdmin, loadUsers, loadFolders]);

  async function handleDeleteUser(id: string, name: string) {
    if (!confirm(`Are you sure you want to delete user "${name}"?`)) return;
    const res = await fetch(`/api/users/${id}`, { method: "DELETE" });
    if (res.ok) loadUsers();
    else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || "Delete failed");
    }
  }

  const filteredUsers = users.filter((u) =>
    matchesSearch(userSearch, u.name, u.email, u.company, u.department)
  );

  const tabs = [
    { id: "users" as Tab,                label: "Users",                icon: Users },
    { id: "folder-permissions" as Tab,   label: "Folder Permissions",   icon: FolderOpen },
    { id: "firmware-permissions" as Tab, label: "Firmware Permissions", icon: Cpu },
    { id: "product-categories" as Tab,  label: "Product Categories",  icon: Tag },
    { id: "system" as Tab,              label: "System",              icon: Globe },
  ];

  if (status === "loading" || !isAdmin) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400">
        <span className="text-sm">Loading...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="h-14 border-b border-gray-200 bg-white px-6 flex items-center flex-shrink-0">
        <h1 className="text-base font-semibold text-gray-900">Settings</h1>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Tab Sidebar */}
        <div className="w-48 border-r border-gray-200 bg-white p-3 flex-shrink-0">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setTab(id)}
              className={cn(
                "w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-left transition-colors mb-1",
                tab === id ? "bg-blue-50 text-blue-700" : "text-gray-600 hover:bg-gray-100"
              )}>
              <Icon className="w-4 h-4 flex-shrink-0" />{label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-6">

          {loadError && (
            <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center justify-between">
              <span>{loadError}</span>
              <button onClick={() => { loadUsers(); loadFolders(); }} className="text-xs underline ml-4">Retry</button>
            </div>
          )}

          {/* Users */}
          {tab === "users" && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <h2 className="text-sm font-semibold text-gray-700">User List</h2>
                  <SearchInput value={userSearch} onChange={setUserSearch} placeholder="Search name, email, company, dept..." />
                  {userSearch && (
                    <span className="text-xs text-gray-400">
                      Showing {filteredUsers.length} / {users.length}
                    </span>
                  )}
                </div>
                <button onClick={() => setShowCreateUser(true)}
                  className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700">
                  <Plus className="w-4 h-4" />Create User
                </button>
              </div>
              <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      {["Name", "Email", "Company", "Department", "Role", "Created", "Actions"].map((h) => (
                        <th key={h} className={cn("px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider", h === "Actions" ? "text-right" : "text-left")}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-sm text-gray-400">
                          {userSearch ? "No matching users" : "No users"}
                        </td>
                      </tr>
                    ) : filteredUsers.map((user) => (
                      <tr key={user.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">{user.name}</td>
                        <td className="px-4 py-3 text-sm text-gray-500">{user.email}</td>
                        <td className="px-4 py-3 text-sm text-gray-500">
                          {user.company ? (
                            <span className="inline-flex items-center gap-1">
                              <Building2 className="w-3 h-3 text-gray-400" />{user.company}
                            </span>
                          ) : <span className="text-gray-300">—</span>}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-500">
                          {user.department ? (
                            <span className="inline-flex items-center gap-1">
                              <Layers className="w-3 h-3 text-gray-400" />{user.department}
                            </span>
                          ) : <span className="text-gray-300">—</span>}
                        </td>
                        <td className="px-4 py-3">
                          <span className={cn("inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full",
                            user.role === "ADMIN" ? "bg-purple-100 text-purple-700" : "bg-gray-100 text-gray-600")}>
                            {user.role === "ADMIN" ? "Admin" : "User"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-500">{formatDate(user.createdAt)}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center gap-1">
                            <button onClick={() => setEditingUser(user)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded">
                              <Pencil className="w-3 h-3" />Edit
                            </button>
                            <button
                              onClick={() => handleDeleteUser(user.id, user.name)}
                              disabled={user.id === session?.user?.id}
                              className={cn(
                                "inline-flex items-center gap-1 px-2 py-1 text-xs rounded",
                                user.id === session?.user?.id
                                  ? "text-transparent cursor-default pointer-events-none"
                                  : "text-red-600 hover:bg-red-50"
                              )}
                            >
                              <Trash2 className="w-3 h-3" />Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Folder Permissions */}
          {tab === "folder-permissions" && (
            <div className="flex flex-col h-full" style={{ minHeight: "500px" }}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-gray-700">Folder Permission Management</h2>
                <p className="text-xs text-gray-400">Select a folder to manage access; permissions cascade to sub-folders</p>
              </div>
              <div className="flex-1">
                <FolderPermissionsTab folders={folders} users={users} />
              </div>
            </div>
          )}

          {/* Firmware Permissions */}
          {tab === "firmware-permissions" && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-gray-700">Firmware Module Permissions</h2>
              </div>
              <FirmwarePermissionsTab users={users} onReload={loadUsers} />
            </div>
          )}

          {/* Product Categories */}
          {tab === "product-categories" && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-gray-700">Product Category Management</h2>
              </div>
              <ProductCategoriesTab />
            </div>
          )}

          {/* System Config */}
          {tab === "system" && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-gray-700">System Configuration</h2>
              </div>
              <SystemConfigTab />
            </div>
          )}
        </div>
      </div>

      {showCreateUser && (
        <CreateUserModal onClose={() => setShowCreateUser(false)} onSuccess={loadUsers} />
      )}
      {editingUser && (
        <EditUserModal user={editingUser} onClose={() => setEditingUser(null)} onSuccess={loadUsers} />
      )}
    </div>
  );
}
