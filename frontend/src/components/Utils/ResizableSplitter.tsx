import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useIsMobile } from '@/hooks/useMediaQuery';
import './ResizableSplitter.css';

interface ResizableSplitterProps {
    leftChild: React.ReactNode;
    rightChild: React.ReactNode;
    initialLeftWidth?: number; // percentage (0-100)
    minLeftWidth?: number; // percentage (0-100)
    maxLeftWidth?: number; // percentage (0-100)
    resizerWidth?: number; // pixels
    breakpoint?: number; // screen width in pixels where it switches to vertical layout
    /** localStorage key to remember the width between visits; omit to not remember it. */
    storageKey?: string;
}

const KEYBOARD_STEP = 2; // percent per arrow key press

function readStoredWidth(key: string | undefined, fallback: number, min: number, max: number): number {
    if (!key) return fallback;
    try {
        const stored = Number(localStorage.getItem(key));
        return Number.isFinite(stored) && stored >= min && stored <= max ? stored : fallback;
    } catch {
        return fallback;
    }
}

/**
 * Two panels side by side with a draggable divider (mouse, touch or pen), which can also be
 * moved with the arrow keys and reset with a double-click. Stacks the panels on small screens.
 */
const ResizableSplitter: React.FC<ResizableSplitterProps> = ({
    leftChild,
    rightChild,
    initialLeftWidth = 50,
    minLeftWidth = 20,
    maxLeftWidth = 80,
    resizerWidth = 6,
    breakpoint = 768, // Default to tablet/mobile breakpoint
    storageKey,
}) => {
    const [leftWidth, setLeftWidth] = useState(() =>
        readStoredWidth(storageKey, initialLeftWidth, minLeftWidth, maxLeftWidth)
    );
    const [isDragging, setIsDragging] = useState(false);
    const isMobile = useIsMobile(breakpoint);
    const containerRef = useRef<HTMLDivElement>(null);

    const clamp = useCallback(
        (value: number) => Math.min(Math.max(value, minLeftWidth), maxLeftWidth),
        [minLeftWidth, maxLeftWidth]
    );

    // Remember the width once the user has finished moving the divider.
    useEffect(() => {
        if (!storageKey || isDragging) return;
        try {
            localStorage.setItem(storageKey, String(Math.round(leftWidth * 10) / 10));
        } catch {
            // Storage can be unavailable (private mode); the width just isn't remembered.
        }
    }, [storageKey, leftWidth, isDragging]);

    const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setIsDragging(true);
    }, []);

    const handlePointerMove = useCallback(
        (e: React.PointerEvent<HTMLDivElement>) => {
            if (!isDragging || !containerRef.current) return;
            const rect = containerRef.current.getBoundingClientRect();
            setLeftWidth(clamp(((e.clientX - rect.left) / rect.width) * 100));
        },
        [isDragging, clamp]
    );

    const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
        setIsDragging(false);
    }, []);

    const handleKeyDown = useCallback(
        (e: React.KeyboardEvent<HTMLDivElement>) => {
            const moves: Record<string, number> = {
                ArrowLeft: leftWidth - KEYBOARD_STEP,
                ArrowRight: leftWidth + KEYBOARD_STEP,
                Home: minLeftWidth,
                End: maxLeftWidth,
            };
            if (e.key in moves) {
                e.preventDefault();
                setLeftWidth(clamp(moves[e.key]));
            }
        },
        [leftWidth, minLeftWidth, maxLeftWidth, clamp]
    );

    // While dragging, keep the resize cursor everywhere and stop text selection.
    useEffect(() => {
        if (!isDragging) return;
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
        return () => {
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
        };
    }, [isDragging]);

    // For mobile screens, render a simple vertical layout
    if (isMobile) {
        return (
            <div className='resizable-splitter-container mobile-layout'>
                <div className='resizable-panel mobile-panel'>{leftChild}</div>
                <div className='resizable-panel mobile-panel'>{rightChild}</div>
            </div>
        );
    }

    const rightWidth = 100 - leftWidth;

    return (
        <div ref={containerRef} className='resizable-splitter-container desktop-layout'>
            <div
                className='resizable-panel left-panel'
                style={{ width: `calc(${leftWidth}% - ${resizerWidth / 2}px)` }}
            >
                {leftChild}
            </div>

            <div
                className={`resizable-resizer ${isDragging ? 'dragging' : ''}`}
                style={{ width: `${resizerWidth}px` }}
                role='separator'
                aria-orientation='vertical'
                aria-label='Resize Input and Output'
                aria-valuenow={Math.round(leftWidth)}
                aria-valuemin={minLeftWidth}
                aria-valuemax={maxLeftWidth}
                tabIndex={0}
                title='Drag to resize, double-click to reset'
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onKeyDown={handleKeyDown}
                onDoubleClick={() => setLeftWidth(initialLeftWidth)}
            >
                <div className='resizer-handle' />
            </div>

            <div
                className='resizable-panel right-panel'
                style={{ width: `calc(${rightWidth}% - ${resizerWidth / 2}px)` }}
            >
                {rightChild}
            </div>
        </div>
    );
};

export default ResizableSplitter;
