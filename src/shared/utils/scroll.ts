import type { WheelEvent } from 'react';

const SCROLL_EDGE_TOLERANCE = 1;

const findScrollableElement = (
  event: WheelEvent<HTMLElement>,
  selector?: string
): HTMLElement | null => {
  const container = event.currentTarget;

  if (!selector) {
    return container;
  }

  const target = event.target as HTMLElement | null;
  if (!target) {
    return null;
  }

  const matched = target.closest<HTMLElement>(selector);
  if (!matched || !container.contains(matched)) {
    return null;
  }

  return matched;
};

export const relayWheelToPage = (
  event: WheelEvent<HTMLElement>,
  options?: { scrollTargetSelector?: string }
) => {
  if (event.defaultPrevented || event.ctrlKey || event.deltaY === 0) {
    return;
  }

  const pageScroller = document.scrollingElement as HTMLElement | null;
  const scrollable = findScrollableElement(event, options?.scrollTargetSelector);

  if (!pageScroller || !scrollable) {
    return;
  }

  const maxScrollTop = scrollable.scrollHeight - scrollable.clientHeight;
  const canScrollInternally = maxScrollTop > SCROLL_EDGE_TOLERANCE;

  if (!canScrollInternally) {
    pageScroller.scrollBy({ top: event.deltaY, behavior: 'auto' });
    event.preventDefault();
    return;
  }

  const nextScrollTop = scrollable.scrollTop + event.deltaY;
  const reachedTop = nextScrollTop <= 0;
  const reachedBottom = nextScrollTop >= maxScrollTop - SCROLL_EDGE_TOLERANCE;

  if (reachedTop || reachedBottom) {
    const availableDelta = reachedTop ? scrollable.scrollTop : maxScrollTop - scrollable.scrollTop;
    const remainingDelta = event.deltaY - (reachedTop ? -availableDelta : availableDelta);

    if (Math.abs(remainingDelta) > SCROLL_EDGE_TOLERANCE) {
      pageScroller.scrollBy({ top: remainingDelta, behavior: 'auto' });
      event.preventDefault();
    }
  }
};
