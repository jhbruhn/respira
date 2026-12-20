/**
 * PatternLayer Component
 *
 * Unified component for rendering pattern layers (both original and uploaded)
 * Handles both interactive (draggable/rotatable) and locked states
 */

import { useCallback, useMemo, memo, type RefObject } from "react";
import { Group, Rect, Transformer } from "react-konva";
import type Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";
import type { PesPatternData } from "../../formats/import/pesImporter";
import {
  calculatePatternCenter,
  convertPenStitchesToPesFormat,
} from "./patternCanvasHelpers";
import { Stitches, PatternBounds, CurrentPosition } from "./KonvaComponents";

interface PatternLayerProps {
  pesData: PesPatternData;
  offset: { x: number; y: number };
  rotation?: number;
  isInteractive: boolean;
  photoMode?: boolean;
  fits?: boolean;
  showProgress?: boolean;
  currentStitchIndex?: number;
  patternGroupRef?: RefObject<Konva.Group | null>;
  transformerRef?: RefObject<Konva.Transformer | null>;
  onPreview?: (point: { x: number; y: number; angle: number } | null) => void;
  onDragEnd?: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onTransformEnd?: (e: KonvaEventObject<Event>) => void;
  attachTransformer?: () => void;
}

export const PatternLayer = memo(function PatternLayer({
  pesData,
  offset,
  rotation = 0,
  isInteractive,
  photoMode = false,
  fits = true,
  showProgress = false,
  currentStitchIndex = 0,
  patternGroupRef,
  transformerRef,
  onPreview,
  onDragEnd,
  onTransformEnd,
  attachTransformer,
}: PatternLayerProps) {
  // Memoize center calculation - this is the pattern center calculation
  // Note: We keep this local calculation here since the component receives
  // pesData as a prop which could be either original or uploaded pattern
  const center = useMemo(
    () => calculatePatternCenter(pesData.bounds),
    [pesData.bounds],
  );

  const stitches = useMemo(
    () => convertPenStitchesToPesFormat(pesData.penStitches),
    [pesData.penStitches],
  );

  // Keep the refs stable while the live bounds change during rotation.
  const bindGroup = useCallback(
    (node: Konva.Group | null) => {
      if (patternGroupRef) patternGroupRef.current = node;
      if (node) attachTransformer?.();
    },
    [patternGroupRef, attachTransformer],
  );
  const bindTransformer = useCallback(
    (node: Konva.Transformer | null) => {
      if (transformerRef) transformerRef.current = node;
      if (node) attachTransformer?.();
    },
    [transformerRef, attachTransformer],
  );
  function preview(e: KonvaEventObject<Event>) {
    const node = e.currentTarget;
    onPreview?.({ x: node.x(), y: node.y(), angle: node.rotation() });
  }
  const groupName = isInteractive ? "pattern-group" : "uploaded-pattern-group";

  return (
    <>
      <Group
        name={groupName}
        ref={isInteractive ? bindGroup : undefined}
        rotation={rotation}
        draggable={isInteractive}
        x={offset.x}
        y={offset.y}
        offsetX={center.x}
        offsetY={center.y}
        onDragMove={onPreview ? preview : undefined}
        onTransform={onPreview ? preview : undefined}
        onDragEnd={
          isInteractive
            ? (e) => {
                onPreview?.(null);
                onDragEnd?.(e);
              }
            : undefined
        }
        onTransformEnd={
          isInteractive
            ? (e) => {
                onPreview?.(null);
                onTransformEnd?.(e);
              }
            : undefined
        }
        onMouseEnter={
          isInteractive
            ? (e) => {
                const stage = e.target.getStage();
                if (stage) stage.container().style.cursor = "move";
              }
            : undefined
        }
        onMouseLeave={
          isInteractive
            ? (e) => {
                const stage = e.target.getStage();
                if (stage) stage.container().style.cursor = "grab";
              }
            : undefined
        }
      >
        <Stitches
          stitches={stitches}
          pesData={pesData}
          currentStitchIndex={currentStitchIndex}
          showProgress={showProgress}
        />
        {photoMode ? (
          <Rect
            x={pesData.bounds.minX}
            y={pesData.bounds.minY}
            width={pesData.bounds.maxX - pesData.bounds.minX}
            height={pesData.bounds.maxY - pesData.bounds.minY}
            fill="transparent"
            stroke={fits ? "#ffb300" : "#ff3939"}
            strokeWidth={2.5}
            strokeScaleEnabled={false}
            dash={[9, 5]}
            shadowColor="black"
            shadowBlur={2}
            shadowOpacity={0.85}
          />
        ) : (
          <PatternBounds bounds={pesData.bounds} />
        )}
      </Group>

      {/* Transformer only for interactive layer */}
      {isInteractive && transformerRef && (
        <Transformer
          ref={bindTransformer}
          enabledAnchors={[]}
          rotateEnabled={true}
          borderEnabled={!photoMode}
          borderStroke="#FF6B6B"
          borderStrokeWidth={2}
          rotationSnaps={photoMode ? [] : [0, 45, 90, 135, 180, 225, 270, 315]}
          rotationSnapTolerance={photoMode ? 0 : 5}
          rotateAnchorCursor="crosshair"
          anchorFill="#ffffff"
          anchorStroke="#0369a1"
          anchorSize={13}
          anchorCornerRadius={7}
          ignoreStroke={true}
          rotateAnchorOffset={20}
        />
      )}

      {/* Current position indicator (only for uploaded pattern with progress) */}
      {!isInteractive && showProgress && currentStitchIndex > 0 && (
        <Group x={offset.x} y={offset.y} offsetX={center.x} offsetY={center.y}>
          <CurrentPosition
            currentStitchIndex={currentStitchIndex}
            stitches={stitches}
          />
        </Group>
      )}
    </>
  );
});
