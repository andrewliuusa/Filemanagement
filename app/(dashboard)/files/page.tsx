"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import {
  FolderOpen,
  Folder,
  ChevronRight,
  ChevronDown,
  Upload,
  Download,
  Trash2,
  Plus,
  File,
  RefreshCw,
  Pencil,
  Check,
  X,
} from "lucide-react";
import { cn, formatBytes, formatDate } from "@/lib/utils";

interface FolderNode {
  id: string;
  name: string;
  parentId: string | null;
  children?: FolderNode[];
}

interface FileItem {
  id: string;
  originalName: string;
  size: number;
  mimeType: string;
  createdAt: string;
  uploadedBy: { name: string };
}

interface UserPermission {
  canUpload: boolean;
  canDownload: boolean;
  canDelete: boolean;
}

function buildTree(folders: FolderNode[]): FolderNode[] {
  const map = new Map<string, FolderNode>();
  const roots: FolderNode[] = [];

  folders.forEach((f) => map.set(f.id, { ...f, children: [] }));

  map.forEach((folder) => {
    if (folder.parentId) {
      const parent = map.get(folder.parentId);
      if (parent) parent.children!.push(folder);
      else roots.push(folder);
    } else {
      roots.push(folder);
    }
  });

  return roots;
}

function FolderTreeItem({
  folder,
  depth,
  selectedId,
  onSelect,
  isAdmin,
  onAddChild,
  onDelete,
  onRename,
}: {
  folder: FolderNode;
  depth: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  isAdmin: boolean;
  onAddChild: (parentId: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, newName: string) => void;
}) {
  const [open, setOpen] = useState(depth === 0);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(folder.name);
  const hasChildren = folder.children && folder.children.length > 0;

  function handleRenameSubmit() {
    const trimmed = editName.trim();
    if (trimmed && trimmed !== folder.name) {
      onRename(folder.id, trimmed);
    }
    setEditing(false);
  }

  return (
    <div>
      <div
        className={cn(
          "flex items-center gap-1 px-2 py-1.5 rounded-md cursor-pointer group hover:bg-gray-100 text-sm",
          selectedId === folder.id && "bg-blue-50 text-blue-700 hover:bg-blue-50"
        )}
        style={{ paddingLeft: `${8 + depth * 16}px` }}
        onClick={() => !editing && onSelect(folder.id)}
      >
        <button
          onClick={(e) => {
            e.stopPropagation();
            setOpen(!open);
          }}
          className="w-4 h-4 flex items-center justify-center text-gray-400 flex-shrink-0"
        >
          {hasChildren ? (
            open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />
          ) : (
            <span className="w-3 h-3" />
          )}
        </button>
        {selectedId === folder.id ? (
          <FolderOpen className="w-4 h-4 flex-shrink-0 text-blue-500" />
        ) : (
          <Folder className="w-4 h-4 flex-shrink-0 text-gray-400" />
        )}
        {editing ? (
          <input
            autoFocus
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleRenameSubmit();
              if (e.key === "Escape") { setEditing(false); setEditName(folder.name); }
            }}
            onClick={(e) => e.stopPropagation()}
            className="flex-1 min-w-0 px-1 py-0 text-sm border border-blue-400 rounded bg-white outline-none"
          />
        ) : (
          <span className="flex-1 truncate">{folder.name}</span>
        )}
        {isAdmin && !editing && (
          <div className="hidden group-hover:flex items-center gap-0.5">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setEditName(folder.name);
                setEditing(true);
              }}
              className="p-0.5 rounded hover:bg-blue-100 text-gray-400 hover:text-blue-600"
              title="Rename"
            >
              <Pencil className="w-3 h-3" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onAddChild(folder.id);
              }}
              className="p-0.5 rounded hover:bg-blue-100 text-gray-400 hover:text-blue-600"
              title="Add sub-folder"
            >
              <Plus className="w-3 h-3" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete(folder.id);
              }}
              className="p-0.5 rounded hover:bg-red-100 text-gray-400 hover:text-red-600"
              title="Delete"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}
        {editing && (
          <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
            <button onClick={handleRenameSubmit} className="p-0.5 rounded hover:bg-green-100 text-green-600" title="Save">
              <Check className="w-3 h-3" />
            </button>
            <button onClick={() => { setEditing(false); setEditName(folder.name); }} className="p-0.5 rounded hover:bg-gray-200 text-gray-400" title="Cancel">
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
      {open && hasChildren && (
        <div>
          {folder.children!.map((child) => (
            <FolderTreeItem
              key={child.id}
              folder={child}
              depth={depth + 1}
              selectedId={selectedId}
              onSelect={onSelect}
              isAdmin={isAdmin}
              onAddChild={onAddChild}
              onDelete={onDelete}
              onRename={onRename}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function FilesPage() {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "ADMIN";

  const [folders, setFolders] = useState<FolderNode[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [permission, setPermission] = useState<UserPermission | null>(null);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [addingFolderParentId, setAddingFolderParentId] = useState<string | null | "root">(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadFolders = useCallback(async () => {
    const res = await fetch("/api/folders");
    if (res.ok) {
      const data = await res.json();
      setFolders(data);
    }
  }, []);

  useEffect(() => {
    loadFolders();

    // Poll every 30 seconds to refresh folder list
    const timer = setInterval(loadFolders, 30_000);

    // Refresh immediately when window regains focus
    const handleFocus = () => loadFolders();
    window.addEventListener("focus", handleFocus);

    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", handleFocus);
    };
  }, [loadFolders]);

  const loadFiles = useCallback(async (folderId: string) => {
    setLoadingFiles(true);
    setFiles([]);
    setPermission(null);

    const res = await fetch(`/api/files?folderId=${folderId}`);
    if (res.ok) {
      setFiles(await res.json());
      if (!isAdmin) {
        const permRes = await fetch(`/api/folders/${folderId}/my-permission`);
        if (permRes.ok) setPermission(await permRes.json());
      }
    } else if (res.status === 403) {
      setPermission({ canUpload: false, canDownload: false, canDelete: false });
    }
    setLoadingFiles(false);
  }, [isAdmin]);

  useEffect(() => {
    if (selectedFolderId) loadFiles(selectedFolderId);
  }, [selectedFolderId, loadFiles]);

  const canUpload = isAdmin || permission?.canUpload;
  const canDownload = isAdmin || permission?.canDownload;
  const canDelete = isAdmin || permission?.canDelete;

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !selectedFolderId) return;

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("folderId", selectedFolderId);

    const res = await fetch("/api/files", { method: "POST", body: formData });
    if (res.ok) {
      await loadFiles(selectedFolderId);
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || "Upload failed");
    }
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleDelete(fileId: string) {
    if (!confirm("Are you sure you want to delete this file?")) return;
    const res = await fetch(`/api/files/${fileId}`, { method: "DELETE" });
    if (res.ok && selectedFolderId) await loadFiles(selectedFolderId);
    else alert("Delete failed");
  }

  async function handleCreateFolder() {
    if (!newFolderName.trim()) return;
    const res = await fetch("/api/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newFolderName.trim(),
        parentId: addingFolderParentId === "root" ? null : addingFolderParentId,
      }),
    });
    if (res.ok) {
      setNewFolderName("");
      setAddingFolderParentId(null);
      await loadFolders();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || "Create failed");
    }
  }

  async function handleDeleteFolder(id: string) {
    if (!confirm("Are you sure you want to delete this folder? (Must have no sub-folders)")) return;
    const res = await fetch(`/api/folders/${id}`, { method: "DELETE" });
    if (res.ok) {
      if (selectedFolderId === id) setSelectedFolderId(null);
      await loadFolders();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || "Delete failed");
    }
  }

  async function handleRenameFolder(id: string, newName: string) {
    const res = await fetch(`/api/folders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName }),
    });
    if (res.ok) {
      await loadFolders();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(err.error || "Rename failed");
    }
  }

  const treeData = buildTree(folders);

  return (
    <div className="flex h-full">
      {/* Sidebar - Folder Tree */}
      <div className="w-64 flex-shrink-0 border-r border-gray-200 bg-white flex flex-col">
        <div className="p-3 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-700">Folders</h2>
          {isAdmin && (
            <button
              onClick={() => setAddingFolderParentId("root")}
              className="p-1 rounded hover:bg-gray-100 text-gray-500 hover:text-gray-700"
              title="New root folder"
            >
              <Plus className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Add folder form */}
        {addingFolderParentId !== null && (
          <div className="p-2 border-b border-gray-200 bg-blue-50">
            <p className="text-xs text-gray-500 mb-1">
              {addingFolderParentId === "root" ? "New root folder" : "New sub-folder"}
            </p>
            <div className="flex gap-1">
              <input
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreateFolder();
                  if (e.key === "Escape") setAddingFolderParentId(null);
                }}
                placeholder="Folder name"
                className="flex-1 text-xs px-2 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <button
                onClick={handleCreateFolder}
                className="text-xs px-2 py-1 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Create
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-auto p-2">
          {treeData.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-4">No folders</p>
          ) : (
            treeData.map((folder) => (
              <FolderTreeItem
                key={folder.id}
                folder={folder}
                depth={0}
                selectedId={selectedFolderId}
                onSelect={setSelectedFolderId}
                isAdmin={isAdmin}
                onAddChild={(parentId) => setAddingFolderParentId(parentId)}
                onDelete={handleDeleteFolder}
                onRename={handleRenameFolder}
              />
            ))
          )}
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="h-14 border-b border-gray-200 bg-white px-6 flex items-center justify-between flex-shrink-0">
          <h1 className="text-base font-semibold text-gray-900">
            {selectedFolderId
              ? folders.find((f) => f.id === selectedFolderId)?.name || "File Management"
              : "File Management"}
          </h1>
          {selectedFolderId && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => loadFiles(selectedFolderId)}
                className="p-1.5 rounded-md hover:bg-gray-100 text-gray-500"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              {canUpload && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={handleUpload}
                    className="hidden"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 disabled:opacity-50"
                  >
                    <Upload className="w-4 h-4" />
                    {uploading ? "Uploading..." : "Upload File"}
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-6">
          {!selectedFolderId ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-400">
              <FolderOpen className="w-12 h-12 mb-3 text-gray-300" />
              <p className="text-sm">Select a folder from the left panel</p>
            </div>
          ) : loadingFiles ? (
            <div className="flex items-center justify-center h-full text-gray-400">
              <RefreshCw className="w-5 h-5 animate-spin mr-2" />
              <span className="text-sm">Loading...</span>
            </div>
          ) : files.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-400">
              <File className="w-12 h-12 mb-3 text-gray-300" />
              <p className="text-sm">No files in this folder</p>
              {canUpload && (
                <p className="text-xs mt-1">Click "Upload File" in the top right to add files</p>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      File Name
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Size
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Uploaded By
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Upload Date
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {files.map((file) => (
                    <tr key={file.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <File className="w-4 h-4 text-gray-400 flex-shrink-0" />
                          <span className="text-sm text-gray-900 truncate max-w-xs">
                            {file.originalName}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500">
                        {formatBytes(file.size)}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500">
                        {file.uploadedBy.name}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500">
                        {formatDate(file.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {canDownload && (
                            <a
                              href={`/api/files/download/${file.id}`}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded"
                            >
                              <Download className="w-3 h-3" />
                              Download
                            </a>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => handleDelete(file.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs text-red-600 hover:bg-red-50 rounded"
                            >
                              <Trash2 className="w-3 h-3" />
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
