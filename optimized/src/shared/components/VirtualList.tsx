import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface VirtualListProps<T> {
  items: T[];
  height: number;
  rowHeight: number;
  overscan?: number;
  getKey: (item: T, index: number) => string;
  renderRow: (item: T, index: number) => React.ReactNode;
}

/**
 * Lightweight react-window equivalent (FixedSizeList architecture):
 * Computes the visible window [startIndex, endIndex] + overscan buffer from
 * scrollTop, mounting only the rows visible inside the scroll container and
 * positioning them with a GPU-composited translateY offset.
 */
function VirtualListInner<T>({
  items,
  height,
  rowHeight,
  overscan = 5,
  getKey,
  renderRow,
}: VirtualListProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const [scrollTop, setScrollTop] = useState(0);

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      if (containerRef.current) {
        setScrollTop(containerRef.current.scrollTop);
      }
    });
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const totalCount = items.length;
  const totalHeight = totalCount * rowHeight;
  const startIndex = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const visibleCount = Math.ceil(height / rowHeight) + overscan * 2;
  const endIndex = Math.min(totalCount, startIndex + visibleCount);
  const offsetY = startIndex * rowHeight;

  const visibleItems: React.ReactNode[] = [];
  for (let i = startIndex; i < endIndex; i++) {
    const item = items[i];
    visibleItems.push(
      <div
        key={getKey(item, i)}
        style={{
          height: rowHeight,
          display: 'grid',
          alignItems: 'center',
          boxSizing: 'border-box',
        }}
      >
        {renderRow(item, i)}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      data-virtual-container="true"
      style={{
        height,
        overflowY: 'auto',
        position: 'relative',
        willChange: 'scroll-position',
      }}
    >
      <div style={{ height: totalHeight, position: 'relative', width: '100%' }}>
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            transform: `translateY(${offsetY}px)`,
            willChange: 'transform',
          }}
        >
          {visibleItems}
        </div>
      </div>
    </div>
  );
}

export const VirtualList = React.memo(VirtualListInner) as typeof VirtualListInner;
