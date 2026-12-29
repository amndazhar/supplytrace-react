/* Adapted from React Bits "Animated List" (reactbits.dev, MIT): items ease in as they scroll into view,
   and the list fades out at the top/bottom edges while there is more to scroll.
   Trimmed to what a record timeline needs — no selection or keyboard navigation. */
import { useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';

function AnimatedItem({ children, index }) {
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.4, once: true });
  const reduce = useReducedMotion();
  return (
    <motion.li ref={ref}
      initial={reduce ? false : { opacity: 0, y: 10, scale: 0.98 }}
      animate={inView || reduce ? { opacity: 1, y: 0, scale: 1 } : {}}
      transition={{ duration: 0.22, delay: Math.min(index, 6) * 0.04, ease: [0.16, 1, 0.3, 1] }}>
      {children}
    </motion.li>
  );
}

/** items: array; renderItem(item, i) → node. maxHeight turns on scrolling with edge fades. */
export default function AnimatedList({ items, renderItem, maxHeight = 420, className = '' }) {
  const [edges, setEdges] = useState({ top: false, bottom: false });
  const onScroll = e => {
    const el = e.currentTarget;
    setEdges({ top: el.scrollTop > 4, bottom: el.scrollTop + el.clientHeight < el.scrollHeight - 4 });
  };
  const measure = el => {
    if (el && !el.dataset.measured) {
      el.dataset.measured = '1';
      setEdges({ top: false, bottom: el.scrollHeight > el.clientHeight + 4 });
    }
  };
  return (
    <div className={`alist ${className}`}>
      <ol className="alist-scroll" style={{ maxHeight }} onScroll={onScroll} ref={measure}>
        {items.map((it, i) => <AnimatedItem key={i} index={i}>{renderItem(it, i)}</AnimatedItem>)}
      </ol>
      <div className="alist-fade top" style={{ opacity: edges.top ? 1 : 0 }} aria-hidden="true" />
      <div className="alist-fade bottom" style={{ opacity: edges.bottom ? 1 : 0 }} aria-hidden="true" />
    </div>
  );
}
