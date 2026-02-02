import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface BattleTimelineProps {
  logs: string[];
}

export const BattleTimeline: React.FC<BattleTimelineProps> = ({ logs }) => {
  // We'll show the last 5 logs, fading out older ones
  const recentLogs = logs.slice(-5).reverse();

  return (
    <div className="absolute top-4 left-4 md:left-auto md:right-4 z-20 w-64 md:w-80 pointer-events-none">
      <div className="flex flex-col gap-2">
        <AnimatePresence initial={false}>
          {recentLogs.map((log, index) => (
            <motion.div
              key={`${log}-${index}`} // Simple key strategy; ideally use unique IDs
              initial={{ opacity: 0, x: 20, height: 0 }}
              animate={{ opacity: 1 - index * 0.15, x: 0, height: 'auto' }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              className={`
                p-2 rounded-sm border-l-2 text-xs font-mono shadow-sm backdrop-blur-sm
                ${index === 0
                  ? 'bg-zinc-900/90 border-hestia-blue-500 text-hestia-blue-100'
                  : 'bg-zinc-950/60 border-zinc-700 text-zinc-400'
                }
              `}
            >
              {log}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};
