import { useState } from "react";
import { X } from "lucide-react";

interface AddTierModalProps {
  onAdd: (name: string, color: string) => void;
  onClose: () => void;
}

/**
 * Modal for adding a new custom tier
 */
function AddTierModal({ onAdd, onClose }: AddTierModalProps) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#9f7aea");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      onAdd(name.trim(), color);
    }
  };

  const presetColors = [
    "#ff7f7f", // Red
    "#ffbf7f", // Orange
    "#ffdf7f", // Yellow-Orange
    "#ffff7f", // Yellow
    "#bfff7f", // Yellow-Green
    "#7fff7f", // Green
    "#7fffff", // Cyan
    "#7fbfff", // Light Blue
    "#7f7fff", // Blue
    "#bf7fff", // Purple
    "#ff7fbf", // Pink
    "#ff7f7f", // Red (loop)
  ];

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
      <div className="bg-gray-800 rounded-lg shadow-xl w-96 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-gray-700">
          <h2 className="text-lg font-semibold">Add Custom Tier</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-600 rounded transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Tier Name */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">
              Tier Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., S+, God Tier, Trash"
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white focus:outline-none focus:border-purple-500"
              autoFocus
              maxLength={20}
            />
          </div>

          {/* Color Picker */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">
              Tier Color
            </label>
            <div className="flex gap-2 items-center mb-2">
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-10 h-10 rounded cursor-pointer border border-gray-600"
              />
              <div
                className="flex-1 h-10 rounded flex items-center justify-center font-bold text-black"
                style={{ backgroundColor: color }}
              >
                {name || "Preview"}
              </div>
            </div>
            {/* Preset colors */}
            <div className="flex flex-wrap gap-1">
              {presetColors.map((presetColor, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => setColor(presetColor)}
                  className={`w-6 h-6 rounded border-2 transition-colors ${
                    color === presetColor ? "border-white" : "border-transparent"
                  }`}
                  style={{ backgroundColor: presetColor }}
                />
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded text-sm font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-not-allowed rounded text-sm font-medium transition-colors"
            >
              Add Tier
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddTierModal;
