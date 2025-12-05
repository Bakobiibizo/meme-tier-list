import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { X, Grid, Scissors, FolderOpen, ZoomIn, ZoomOut, RotateCcw } from "lucide-react";

interface SliceImageModalProps {
  onSlice: (imageDataUrls: string[]) => void;
  onClose: () => void;
}

/**
 * Modal for slicing an image into a grid of cards
 */
function SliceImageModal({ onSlice, onClose }: SliceImageModalProps) {
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [rows, setRows] = useState(3);
  const [cols, setCols] = useState(3);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [isSlicing, setIsSlicing] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const previewRef = useRef<HTMLDivElement>(null);

  // Load image preview when path changes
  useEffect(() => {
    if (!imagePath) return;

    const loadPreview = async () => {
      try {
        // Get dimensions and preview from backend
        const [width, height, dataUrl] = await invoke<[number, number, string]>(
          "get_image_preview",
          { path: imagePath }
        );
        setDimensions({ width, height });
        setImagePreview(dataUrl);
      } catch (error) {
        console.error("Failed to load preview:", error);
      }
    };

    loadPreview();
  }, [imagePath]);

  const handleSelectImage = async () => {
    try {
      const selected = await open({
        multiple: false,
        filters: [
          {
            name: "Images",
            extensions: ["png", "jpg", "jpeg", "gif", "webp", "bmp"],
          },
        ],
      });

      if (selected && !Array.isArray(selected)) {
        setImagePath(selected);
      }
    } catch (error) {
      console.error("Failed to select image:", error);
    }
  };

  const handleSlice = async () => {
    if (!imagePath) return;

    setIsSlicing(true);
    try {
      const slices = await invoke<string[]>("slice_image", {
        path: imagePath,
        rows,
        cols,
        offsetX,
        offsetY,
      });
      onSlice(slices);
      onClose();
    } catch (error) {
      console.error("Failed to slice image:", error);
      alert(`Failed to slice image: ${error}`);
    } finally {
      setIsSlicing(false);
    }
  };

  const totalCards = rows * cols;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
      <div className="bg-gray-800 rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-gray-700">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Scissors size={20} />
            Slice Image into Cards
          </h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-600 rounded transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4 space-y-4">
          {/* Image Selection */}
          <div>
            <button
              onClick={handleSelectImage}
              className="flex items-center gap-2 px-4 py-3 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm font-medium transition-colors w-full justify-center border-2 border-dashed border-gray-600"
            >
              <FolderOpen size={20} />
              {imagePath ? "Change Image" : "Select Image to Slice"}
            </button>
            {imagePath && (
              <p className="text-xs text-gray-400 mt-2 truncate">{imagePath}</p>
            )}
          </div>

          {/* Preview with Grid Overlay */}
          {imagePath && (
            <div className="relative bg-gray-900 rounded-lg overflow-hidden">
              {/* Zoom controls */}
              <div className="absolute top-2 right-2 z-10 flex gap-1">
                <button
                  onClick={() => setZoom(z => Math.max(0.5, z - 0.25))}
                  className="p-1.5 bg-black/70 hover:bg-black/90 rounded transition-colors"
                  title="Zoom out"
                >
                  <ZoomOut size={16} />
                </button>
                <span className="px-2 py-1 bg-black/70 rounded text-xs min-w-12 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  onClick={() => setZoom(z => Math.min(4, z + 0.25))}
                  className="p-1.5 bg-black/70 hover:bg-black/90 rounded transition-colors"
                  title="Zoom in"
                >
                  <ZoomIn size={16} />
                </button>
                <button
                  onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}
                  className="p-1.5 bg-black/70 hover:bg-black/90 rounded transition-colors"
                  title="Reset view"
                >
                  <RotateCcw size={16} />
                </button>
              </div>

              {imagePreview ? (
                <div 
                  ref={previewRef}
                  className="relative h-80 overflow-hidden cursor-grab active:cursor-grabbing"
                  onMouseDown={(e) => {
                    setIsPanning(true);
                    setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
                  }}
                  onMouseMove={(e) => {
                    if (isPanning) {
                      setPan({ x: e.clientX - panStart.x, y: e.clientY - panStart.y });
                    }
                  }}
                  onMouseUp={() => setIsPanning(false)}
                  onMouseLeave={() => setIsPanning(false)}
                  onWheel={(e) => {
                    e.preventDefault();
                    const delta = e.deltaY > 0 ? -0.1 : 0.1;
                    setZoom(z => Math.max(0.5, Math.min(4, z + delta)));
                  }}
                >
                  <div
                    style={{
                      transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                      transformOrigin: "center center",
                      transition: isPanning ? "none" : "transform 0.1s ease-out",
                    }}
                    className="w-full h-full flex items-center justify-center"
                  >
                    <div className="relative inline-block">
                      <img
                        src={imagePreview}
                        alt="Preview"
                        className="block"
                        style={{ maxHeight: "320px", maxWidth: "100%" }}
                        draggable={false}
                      />
                      {/* Grid Overlay with offset - positioned relative to image */}
                      <div
                        className="absolute pointer-events-none"
                        style={{
                          left: `${(offsetX / (dimensions?.width || 1)) * 100}%`,
                          top: `${(offsetY / (dimensions?.height || 1)) * 100}%`,
                          width: `${(((dimensions?.width || 1) - offsetX) / (dimensions?.width || 1)) * 100}%`,
                          height: `${(((dimensions?.height || 1) - offsetY) / (dimensions?.height || 1)) * 100}%`,
                          display: "grid",
                          gridTemplateRows: `repeat(${rows}, 1fr)`,
                          gridTemplateColumns: `repeat(${cols}, 1fr)`,
                        }}
                      >
                        {Array.from({ length: totalCards }).map((_, i) => (
                          <div
                            key={i}
                            className="border border-purple-500/70"
                            style={{ minWidth: 0, minHeight: 0 }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-80 flex items-center justify-center text-gray-500">
                  Loading preview...
                </div>
              )}
              {dimensions && (
                <div className="absolute bottom-2 left-2 bg-black/70 px-2 py-1 rounded text-xs">
                  {dimensions.width} × {dimensions.height} | Drag to pan, scroll to zoom
                </div>
              )}
            </div>
          )}

          {/* Grid Settings */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Columns
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="1"
                  max="50"
                  value={Math.min(cols, 50)}
                  onChange={(e) => setCols(parseInt(e.target.value))}
                  className="flex-1"
                />
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={cols}
                  onChange={(e) => setCols(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-16 px-2 py-1 bg-gray-700 border border-gray-600 rounded text-center text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Rows
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="1"
                  max="50"
                  value={Math.min(rows, 50)}
                  onChange={(e) => setRows(parseInt(e.target.value))}
                  className="flex-1"
                />
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={rows}
                  onChange={(e) => setRows(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-16 px-2 py-1 bg-gray-700 border border-gray-600 rounded text-center text-sm"
                />
              </div>
            </div>
          </div>

          {/* Origin Offset */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Offset X (px)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="0"
                  max={dimensions ? Math.floor(dimensions.width / 2) : 200}
                  step="0.5"
                  value={offsetX}
                  onChange={(e) => setOffsetX(parseFloat(e.target.value))}
                  className="flex-1"
                />
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={offsetX}
                  onChange={(e) => setOffsetX(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="w-20 px-2 py-1 bg-gray-700 border border-gray-600 rounded text-center text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Offset Y (px)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="0"
                  max={dimensions ? Math.floor(dimensions.height / 2) : 200}
                  step="0.5"
                  value={offsetY}
                  onChange={(e) => setOffsetY(parseFloat(e.target.value))}
                  className="flex-1"
                />
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={offsetY}
                  onChange={(e) => setOffsetY(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="w-20 px-2 py-1 bg-gray-700 border border-gray-600 rounded text-center text-sm"
                />
              </div>
            </div>
          </div>

          {/* Quick Presets */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Quick Presets
            </label>
            <div className="flex flex-wrap gap-2">
              {[
                { r: 2, c: 2, label: "2×2" },
                { r: 3, c: 3, label: "3×3" },
                { r: 4, c: 4, label: "4×4" },
                { r: 5, c: 5, label: "5×5" },
                { r: 4, c: 6, label: "4×6" },
                { r: 6, c: 8, label: "6×8" },
                { r: 8, c: 10, label: "8×10" },
                { r: 12, c: 11, label: "12×11" },
              ].map(({ r, c, label }) => (
                <button
                  key={label}
                  onClick={() => {
                    setRows(r);
                    setCols(c);
                  }}
                  className={`px-3 py-1 rounded text-sm transition-colors ${
                    rows === r && cols === c
                      ? "bg-purple-600"
                      : "bg-gray-700 hover:bg-gray-600"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Cell size info */}
          {dimensions && (
            <div className="text-xs text-gray-400 bg-gray-700/50 p-2 rounded">
              Cell size: ~{Math.floor((dimensions.width - offsetX) / cols)} × {Math.floor((dimensions.height - offsetY) / rows)} px
              {(offsetX > 0 || offsetY > 0) && (
                <span className="ml-2 text-purple-400">
                  (offset: {offsetX}, {offsetY})
                </span>
              )}
            </div>
          )}

          {/* Info */}
          <div className="flex items-center gap-2 text-sm text-gray-400 bg-gray-700/50 p-3 rounded">
            <Grid size={16} />
            <span>
              This will create <strong className="text-white">{totalCards}</strong> cards
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-4 py-3 bg-gray-700">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-600 hover:bg-gray-500 rounded text-sm font-medium transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSlice}
            disabled={!imagePath || isSlicing}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-not-allowed rounded text-sm font-medium transition-colors"
          >
            <Scissors size={16} />
            {isSlicing ? "Slicing..." : `Slice into ${totalCards} Cards`}
          </button>
        </div>
      </div>
    </div>
  );
}

export default SliceImageModal;
