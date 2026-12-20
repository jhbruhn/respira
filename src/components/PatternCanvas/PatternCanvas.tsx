import { resolveHoop, useHoopStore, type Field } from "@/stores/useHoopStore";
import { Placement } from "./photo/Placement";
import { HoopGuides } from "./photo/HoopGuides";
import { usePatternValidation } from "@/hooks/domain/usePatternValidation";
import { useEffect, useRef, useMemo, useState, useCallback } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  useMachineStore,
  usePatternUploaded,
} from "../../stores/useMachineStore";
import { useMachineUploadStore } from "../../stores/useMachineUploadStore";
import { usePatternStore } from "../../stores/usePatternStore";
import { FabricPhoto, type FabricOverlay } from "./photo/FabricPhoto";
import { Stage, Layer, Image as KonvaImage } from "react-konva";
import Konva from "konva";
import { PhotoIcon, SunIcon, MoonIcon } from "@heroicons/react/24/solid";
import { Grid, Origin, Hoop } from "./KonvaComponents";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { ThreadLegend } from "./ThreadLegend";
import { PatternPositionIndicator } from "./PatternPositionIndicator";
import { PositionPresets } from "./PositionPresets";
import { ZoomControls } from "./ZoomControls";
import { PatternLayer } from "./PatternLayer";
import { Switch } from "@/components/ui/switch";
import { useCanvasViewport, usePatternTransform } from "@/hooks";

export function PatternCanvas() {
  // Machine store
  const { sewingProgress, machineInfo } = useMachineStore(
    useShallow((state) => ({
      sewingProgress: state.sewingProgress,
      machineInfo: state.machineInfo,
    })),
  );

  // Machine upload store
  const { isUploading } = useMachineUploadStore(
    useShallow((state) => ({
      isUploading: state.isUploading,
    })),
  );

  // Pattern store
  const {
    pesData,
    patternOffset: initialPatternOffset,
    patternRotation: initialPatternRotation,
    uploadedPesData,
    uploadedPatternOffset: initialUploadedPatternOffset,
    setPatternOffset,
    setPatternRotation,
  } = usePatternStore(
    useShallow((state) => ({
      pesData: state.pesData,
      patternOffset: state.patternOffset,
      patternRotation: state.patternRotation,
      uploadedPesData: state.uploadedPesData,
      uploadedPatternOffset: state.uploadedPatternOffset,
      setPatternOffset: state.setPatternOffset,
      setPatternRotation: state.setPatternRotation,
    })),
  );

  const selection = useHoopStore();
  useEffect(
    () => () => {
      useHoopStore.getState().identify(null);
    },
    [pesData],
  );
  const hoop = resolveHoop(machineInfo, selection);
  const opening = hoop.field === 70 ? 95.5 : 130;
  const [fabric, setFabric] = useState<FabricOverlay | null>(null);
  const [owner, setOwner] = useState(pesData);
  if (owner !== pesData) {
    setOwner(pesData);
    setFabric(null);
  }
  function changePhoto(value: FabricOverlay | null) {
    selection.identify(value?.field ?? null);
    setFabric(value);
  }
  // Derived state: pattern is uploaded if machine has pattern info
  const patternUploaded = usePatternUploaded();
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage | null>(null);

  const editable =
    !!pesData &&
    !isUploading &&
    !uploadedPesData &&
    !patternUploaded &&
    (!machineInfo ||
      ([700, 1000].includes(machineInfo.maxWidth) &&
        machineInfo.maxHeight === machineInfo.maxWidth));
  const photoMode = editable && !!fabric;
  // Canvas viewport (zoom, pan, container size)
  const {
    stagePos,
    stageScale,
    containerSize,
    handleWheel,
    handleZoomIn,
    handleZoomOut,
    handleZoomReset,
    handleStageDragStart,
    handleStageDragEnd,
  } = useCanvasViewport({
    photoSize: photoMode ? opening * 10 : 0,
    containerRef,
    pesData,
    uploadedPesData,
    machineInfo: hoop,
  });

  // Handler for position preset selection
  const handlePositionPreset = useCallback(
    (offset: { x: number; y: number }) => {
      setPatternOffset(offset.x, offset.y);
    },
    [setPatternOffset],
  );

  // Pattern transform (position, rotation, drag/transform)
  const {
    localPatternOffset,
    localPatternRotation,
    patternGroupRef,
    transformerRef,
    attachTransformer,
    handlePatternDragEnd,
    handleTransformEnd,
  } = usePatternTransform({
    pesData,
    initialPatternOffset,
    initialPatternRotation,
    setPatternOffset,
    setPatternRotation,
    patternUploaded,
    isUploading,
  });

  const [preview, setPreview] = useState<{
    x: number;
    y: number;
    angle: number;
  } | null>(null);
  const position = preview ?? localPatternOffset;
  const angle = preview?.angle ?? localPatternRotation;
  const { fits } = usePatternValidation({
    pesData,
    machineInfo: hoop,
    patternOffset: position,
    patternRotation: angle,
  });
  const [previewDark, setPreviewDark] = useState(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
  );

  const canvasBg = previewDark
    ? "bg-gray-900 border-gray-600"
    : "bg-gray-200 border-gray-300";
  const canvasGridColor = previewDark ? "#404040" : "#e0e0e0";
  const canvasOriginColor = previewDark ? "#999999" : "#888888";

  const hasPattern = pesData || uploadedPesData;
  const borderColor = hasPattern
    ? "border-tertiary-600 dark:border-tertiary-500"
    : "border-gray-400 dark:border-gray-600";
  const iconColor = hasPattern
    ? "text-tertiary-600 dark:text-tertiary-400"
    : "text-gray-600 dark:text-gray-400";

  // Memoize the display pattern to avoid recalculation
  const displayPattern = useMemo(
    () => uploadedPesData || pesData,
    [uploadedPesData, pesData],
  );

  // Memoize pattern dimensions calculation
  const patternDimensions = useMemo(() => {
    if (!displayPattern) return null;
    const width = (
      (displayPattern.bounds.maxX - displayPattern.bounds.minX) /
      10
    ).toFixed(1);
    const height = (
      (displayPattern.bounds.maxY - displayPattern.bounds.minY) /
      10
    ).toFixed(1);
    return `${width} × ${height} mm`;
  }, [displayPattern]);

  return (
    <Card
      className={`p-0 gap-0 lg:h-full flex flex-col border-l-4 ${borderColor}`}
    >
      <CardHeader className="p-4 pb-3">
        <div className="flex items-start gap-3">
          <PhotoIcon className={`w-6 h-6 ${iconColor} flex-shrink-0 mt-0.5`} />
          <div className="flex-1 min-w-0 flex items-center justify-between">
            <div>
              <CardTitle className="text-sm">Pattern Preview</CardTitle>
              {hasPattern ? (
                <CardDescription className="text-xs">
                  {patternDimensions}
                </CardDescription>
              ) : (
                <CardDescription className="text-xs">
                  No pattern loaded
                </CardDescription>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {editable && (
                <FabricPhoto value={fabric} onChange={changePhoto} />
              )}
              <SunIcon className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />
              <Switch
                checked={previewDark}
                onCheckedChange={setPreviewDark}
                aria-label="Toggle preview background"
              />
              <MoonIcon className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />
            </div>
          </div>
        </div>
        {editable && (
          <div className="flex items-center flex-wrap gap-3 text-xs">
            <label className="flex items-center gap-1">
              Hoop
              <select
                aria-label="Hoop size"
                className="bg-background border rounded px-2 py-1"
                value={selection.manual ?? "auto"}
                disabled={!!fabric}
                onChange={(e) =>
                  selection.select(
                    e.target.value === "auto"
                      ? null
                      : (Number(e.target.value) as Field),
                  )
                }
              >
                <option value="auto">
                  Auto (
                  {selection.detected ??
                    (machineInfo?.maxWidth === 700 ? 70 : 100)}{" "}
                  mm)
                </option>
                <option value="70">70 × 70 mm</option>
                <option value="100">100 × 100 mm</option>
              </select>
            </label>
            {photoMode && (
              <Placement
                fits={fits && !hoop.conflict}
                field={hoop.field}
                opening={opening}
              />
            )}
            {hoop.conflict ? (
              <span role="alert" className="text-red-500">
                Hoop mismatch. Upload blocked. Remove the photo and check hoop
                size.
              </span>
            ) : (
              <span className="text-muted-foreground">
                {hoop.field === 70 ? "MFP70 · Experimental. " : ""}
                {photoMode
                  ? "Verify the detected size."
                  : "Check the installed hoop before uploading."}
              </span>
            )}
          </div>
        )}
      </CardHeader>
      <CardContent className="px-4 pt-0 pb-4 flex-1 flex flex-col min-h-0">
        <div
          className={`relative w-full flex-1 min-h-0 border rounded overflow-hidden ${canvasBg}`}
          ref={containerRef}
        >
          {containerSize.width > 0 && (
            <Stage
              width={containerSize.width}
              height={containerSize.height}
              x={stagePos.x}
              y={stagePos.y}
              scaleX={stageScale}
              scaleY={stageScale}
              draggable
              onWheel={handleWheel}
              onDragStart={handleStageDragStart}
              onDragEnd={handleStageDragEnd}
              ref={(node) => {
                stageRef.current = node;
                if (node) {
                  node.container().style.cursor = "grab";
                }
              }}
            >
              {/* Background layer: grid, origin, hoop - static, no event listening */}
              <Layer listening={false}>
                {displayPattern && (
                  <>
                    {editable && fabric && (
                      <KonvaImage
                        image={fabric.image}
                        listening={false}
                        opacity={fabric.opacity}
                        x={-opening * 5}
                        y={-opening * 5}
                        width={opening * 10}
                        height={opening * 10}
                      />
                    )}
                    {!photoMode && (
                      <Grid
                        gridSize={100}
                        bounds={displayPattern.bounds}
                        machineInfo={hoop}
                        colorOverride={canvasGridColor}
                      />
                    )}
                    <Origin colorOverride={canvasOriginColor} />
                    {photoMode ? (
                      <HoopGuides opening={opening} field={hoop.field} />
                    ) : (
                      <Hoop machineInfo={hoop} />
                    )}
                  </>
                )}
              </Layer>

              {/* Original pattern layer: draggable with transformer (shown before upload starts) */}
              <Layer
                visible={!isUploading && !patternUploaded && !uploadedPesData}
              >
                {pesData && (
                  <PatternLayer
                    pesData={pesData}
                    offset={localPatternOffset}
                    rotation={localPatternRotation}
                    photoMode={photoMode}
                    fits={fits && !hoop.conflict}
                    isInteractive={true}
                    showProgress={false}
                    currentStitchIndex={0}
                    patternGroupRef={patternGroupRef}
                    transformerRef={transformerRef}
                    onPreview={setPreview}
                    onDragEnd={handlePatternDragEnd}
                    onTransformEnd={handleTransformEnd}
                    attachTransformer={attachTransformer}
                  />
                )}
              </Layer>

              {/* Uploaded pattern layer: locked, rotation baked in (shown during and after upload) */}
              <Layer
                visible={isUploading || patternUploaded || !!uploadedPesData}
              >
                {uploadedPesData && (
                  <PatternLayer
                    pesData={uploadedPesData}
                    offset={initialUploadedPatternOffset}
                    isInteractive={false}
                    showProgress={true}
                    currentStitchIndex={sewingProgress?.currentStitch || 0}
                  />
                )}
              </Layer>
            </Stage>
          )}

          {/* Placeholder overlay when no pattern is loaded */}
          {!hasPattern && (
            <div className="flex items-center justify-center h-full text-gray-600 dark:text-gray-400 italic">
              Load a PES file to preview the pattern
            </div>
          )}

          {/* Pattern info overlays */}
          {displayPattern && (
            <>
              <ThreadLegend colors={displayPattern.uniqueColors} />

              {pesData &&
                !patternUploaded &&
                !isUploading &&
                !uploadedPesData && (
                  <PositionPresets
                    pesData={pesData}
                    patternRotation={angle}
                    offset={position}
                    onRotate={setPatternRotation}
                    machineInfo={hoop}
                    onPositionSelect={handlePositionPreset}
                    disabled={false}
                  />
                )}

              {(patternUploaded || uploadedPesData || isUploading) && (
                <PatternPositionIndicator
                  offset={initialUploadedPatternOffset}
                  rotation={localPatternRotation}
                  isLocked={patternUploaded || !!uploadedPesData}
                  isUploading={isUploading}
                />
              )}

              <ZoomControls
                scale={stageScale}
                onZoomIn={handleZoomIn}
                onZoomOut={handleZoomOut}
                onZoomReset={handleZoomReset}
              />
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
