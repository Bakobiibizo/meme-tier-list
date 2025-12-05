import { useState, useRef, useEffect, useCallback } from "react";
import { X, Pen, Eraser, Type, RotateCcw, Save, Trash2 } from "lucide-react";
import type { Card, EditorState, DrawingTool } from "../types";

interface CardEditorModalProps {
  card: Card;
  onSave: (card: Card) => void;
  onDelete: (cardId: string) => void;
  onClose: () => void;
}

const CANVAS_SIZE = 400;

/**
 * Modal for editing a card - adding text or drawing on it
 */
function CardEditorModal({ card, onSave, onDelete, onClose }: CardEditorModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [text, setText] = useState(card.text || "");
  const [textPosition, setTextPosition] = useState(
    card.textPosition || { x: 10, y: 30 }
  );
  const [editorState, setEditorState] = useState<EditorState>({
    tool: "pen",
    color: "#ffffff",
    brushSize: 4,
    fontSize: card.textStyle?.fontSize || 24,
    fontFamily: card.textStyle?.fontFamily || "Impact",
  });
  const [isDraggingText, setIsDraggingText] = useState(false);

  // Load image and existing overlay onto canvases
  useEffect(() => {
    const canvas = canvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    if (!canvas || !overlayCanvas) return;

    const ctx = canvas.getContext("2d");
    const overlayCtx = overlayCanvas.getContext("2d");
    if (!ctx || !overlayCtx) return;

    // Load base image
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.drawImage(img, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
    };
    img.src = card.imageData;

    // Load existing overlay if present
    if (card.drawingOverlay) {
      const overlayImg = new Image();
      overlayImg.onload = () => {
        overlayCtx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
        overlayCtx.drawImage(overlayImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
      };
      overlayImg.src = card.drawingOverlay;
    }
  }, [card.imageData, card.drawingOverlay]);

  const getCanvasCoords = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>): { x: number; y: number } => {
      const canvas = overlayCanvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY,
      };
    },
    []
  );

  const startDrawing = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (editorState.tool === "text") {
        // Position text where clicked
        const coords = getCanvasCoords(e);
        setTextPosition({ x: coords.x, y: coords.y });
        return;
      }

      setIsDrawing(true);
      const overlayCanvas = overlayCanvasRef.current;
      if (!overlayCanvas) return;

      const ctx = overlayCanvas.getContext("2d");
      if (!ctx) return;

      const coords = getCanvasCoords(e);
      ctx.beginPath();
      ctx.moveTo(coords.x, coords.y);
    },
    [editorState.tool, getCanvasCoords]
  );

  const draw = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!isDrawing) return;

      const overlayCanvas = overlayCanvasRef.current;
      if (!overlayCanvas) return;

      const ctx = overlayCanvas.getContext("2d");
      if (!ctx) return;

      const coords = getCanvasCoords(e);

      if (editorState.tool === "eraser") {
        ctx.globalCompositeOperation = "destination-out";
        ctx.lineWidth = editorState.brushSize * 3;
      } else {
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = editorState.color;
        ctx.lineWidth = editorState.brushSize;
      }

      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineTo(coords.x, coords.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(coords.x, coords.y);
    },
    [isDrawing, editorState, getCanvasCoords]
  );

  const stopDrawing = useCallback(() => {
    setIsDrawing(false);
    const overlayCanvas = overlayCanvasRef.current;
    if (!overlayCanvas) return;

    const ctx = overlayCanvas.getContext("2d");
    if (ctx) {
      ctx.beginPath();
    }
  }, []);

  const clearOverlay = useCallback(() => {
    const overlayCanvas = overlayCanvasRef.current;
    if (!overlayCanvas) return;

    const ctx = overlayCanvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    }
  }, []);

  const handleSave = useCallback(() => {
    const overlayCanvas = overlayCanvasRef.current;

    const updatedCard: Card = {
      ...card,
      text: text.trim() || undefined,
      textPosition: text.trim() ? textPosition : undefined,
      textStyle: text.trim()
        ? {
            fontSize: editorState.fontSize,
            color: editorState.color,
            fontFamily: editorState.fontFamily,
          }
        : undefined,
      drawingOverlay: overlayCanvas?.toDataURL("image/png") || undefined,
    };

    onSave(updatedCard);
  }, [card, text, textPosition, editorState, onSave]);

  const setTool = (tool: DrawingTool) => {
    setEditorState((prev) => ({ ...prev, tool }));
  };

  // Handle text drag
  const handleTextMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsDraggingText(true);
  };

  const handleTextMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isDraggingText) return;
      const coords = getCanvasCoords(e as unknown as React.MouseEvent<HTMLCanvasElement>);
      setTextPosition({ x: coords.x, y: coords.y });
    },
    [isDraggingText, getCanvasCoords]
  );

  const handleTextMouseUp = () => {
    setIsDraggingText(false);
  };

  const fontFamilies = ["Impact", "Arial", "Comic Sans MS", "Times New Roman", "Courier New"];
  const presetColors = ["#ffffff", "#000000", "#ff0000", "#00ff00", "#0000ff", "#ffff00", "#ff00ff", "#00ffff"];

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
      <div className="bg-gray-800 rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-gray-700">
          <h2 className="text-lg font-semibold">Edit Card</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-600 rounded transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Canvas Area */}
          <div
            className="flex-1 p-4 flex items-center justify-center bg-gray-900"
            onMouseMove={handleTextMouseMove}
            onMouseUp={handleTextMouseUp}
            onMouseLeave={handleTextMouseUp}
          >
            <div className="relative" style={{ width: CANVAS_SIZE, height: CANVAS_SIZE }}>
              {/* Base image canvas */}
              <canvas
                ref={canvasRef}
                width={CANVAS_SIZE}
                height={CANVAS_SIZE}
                className="absolute inset-0 rounded-lg"
              />
              {/* Drawing overlay canvas */}
              <canvas
                ref={overlayCanvasRef}
                width={CANVAS_SIZE}
                height={CANVAS_SIZE}
                className="absolute inset-0 rounded-lg cursor-crosshair drawing-canvas"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
              />
              {/* Text overlay (draggable) */}
              {text && (
                <div
                  className="absolute cursor-move select-none"
                  style={{
                    left: textPosition.x,
                    top: textPosition.y,
                    fontSize: editorState.fontSize,
                    fontFamily: editorState.fontFamily,
                    color: editorState.color,
                    textShadow: "2px 2px 4px rgba(0,0,0,0.9)",
                    transform: "translate(0, -50%)",
                    whiteSpace: "pre-wrap",
                    maxWidth: CANVAS_SIZE - textPosition.x,
                    wordBreak: "break-word",
                  }}
                  onMouseDown={handleTextMouseDown}
                >
                  {text}
                </div>
              )}
            </div>
          </div>

          {/* Tools Panel */}
          <div className="w-72 bg-gray-800 border-l border-gray-700 p-4 overflow-y-auto">
            <div className="space-y-6">
              {/* Tool Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Tool
                </label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setTool("pen")}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded transition-colors ${
                      editorState.tool === "pen"
                        ? "bg-purple-600"
                        : "bg-gray-700 hover:bg-gray-600"
                    }`}
                  >
                    <Pen size={16} />
                    Pen
                  </button>
                  <button
                    onClick={() => setTool("eraser")}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded transition-colors ${
                      editorState.tool === "eraser"
                        ? "bg-purple-600"
                        : "bg-gray-700 hover:bg-gray-600"
                    }`}
                  >
                    <Eraser size={16} />
                    Eraser
                  </button>
                  <button
                    onClick={() => setTool("text")}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded transition-colors ${
                      editorState.tool === "text"
                        ? "bg-purple-600"
                        : "bg-gray-700 hover:bg-gray-600"
                    }`}
                  >
                    <Type size={16} />
                    Text
                  </button>
                </div>
              </div>

              {/* Color Picker */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Color
                </label>
                <div className="flex items-center gap-2 mb-2">
                  <input
                    type="color"
                    value={editorState.color}
                    onChange={(e) =>
                      setEditorState((prev) => ({ ...prev, color: e.target.value }))
                    }
                    className="w-10 h-10 rounded cursor-pointer border border-gray-600"
                  />
                  <span className="text-sm text-gray-400">{editorState.color}</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {presetColors.map((color) => (
                    <button
                      key={color}
                      onClick={() =>
                        setEditorState((prev) => ({ ...prev, color }))
                      }
                      className={`w-6 h-6 rounded border-2 transition-colors ${
                        editorState.color === color
                          ? "border-white"
                          : "border-transparent"
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              {/* Brush Size */}
              {(editorState.tool === "pen" || editorState.tool === "eraser") && (
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Brush Size: {editorState.brushSize}px
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="30"
                    value={editorState.brushSize}
                    onChange={(e) =>
                      setEditorState((prev) => ({
                        ...prev,
                        brushSize: parseInt(e.target.value),
                      }))
                    }
                    className="w-full"
                  />
                </div>
              )}

              {/* Text Options */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Text
                </label>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Enter text..."
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:outline-none focus:border-purple-500 resize-none"
                  rows={3}
                />
              </div>

              {/* Font Size */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Font Size: {editorState.fontSize}px
                </label>
                <input
                  type="range"
                  min="12"
                  max="72"
                  value={editorState.fontSize}
                  onChange={(e) =>
                    setEditorState((prev) => ({
                      ...prev,
                      fontSize: parseInt(e.target.value),
                    }))
                  }
                  className="w-full"
                />
              </div>

              {/* Font Family */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Font
                </label>
                <select
                  value={editorState.fontFamily}
                  onChange={(e) =>
                    setEditorState((prev) => ({
                      ...prev,
                      fontFamily: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:outline-none focus:border-purple-500"
                >
                  {fontFamilies.map((font) => (
                    <option key={font} value={font} style={{ fontFamily: font }}>
                      {font}
                    </option>
                  ))}
                </select>
              </div>

              {/* Clear Button */}
              <button
                onClick={clearOverlay}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 rounded text-sm font-medium transition-colors"
              >
                <RotateCcw size={16} />
                Clear Drawing
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-between px-4 py-3 bg-gray-700">
          <button
            onClick={() => {
              onDelete(card.id);
              onClose();
            }}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 rounded text-sm font-medium transition-colors"
          >
            <Trash2 size={16} />
            Delete Card
          </button>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-600 hover:bg-gray-500 rounded text-sm font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded text-sm font-medium transition-colors"
            >
              <Save size={16} />
              Save Changes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CardEditorModal;
