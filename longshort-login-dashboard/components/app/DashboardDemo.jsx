'use client';
import { useEffect, useState } from 'react';
import Dashboard from './Dashboard';
import { EXAMPLE, SECOND } from './sample';

// Only for looking at the design. It fakes the processing with a timer, so never ship it: delete this file after connecting real data.
export default function DashboardDemo({ empty = false }) {
  const [projects, setProjects] = useState(empty ? [] : [EXAMPLE]);
  const [job, setJob] = useState(null);
  const [deleted, setDeleted] = useState(null);

  useEffect(() => {
    if (!job) return;
    const id = setTimeout(() => {
      if (job.percent < 100) return setJob({ percent: job.percent + 4 });
      setJob(null);
      setProjects((list) => [SECOND, ...list.filter((p) => p.id !== SECOND.id)]);
    }, 380);
    return () => clearTimeout(id);
  }, [job]);

  return (
    <Dashboard
      projects={projects}
      job={job}
      freeLeft={3}
      returning={!!deleted}
      onLink={() => setJob({ percent: 0 })}
      onUpload={() => setJob({ percent: 0 })}
      onStop={() => setJob(null)}
      onDelete={(id) => {
        setDeleted(projects.find((p) => p.id === id));
        setProjects(projects.filter((p) => p.id !== id));
      }}
      onUndo={
        deleted
          ? () => {
              setProjects([deleted]);
              setDeleted(null);
            }
          : undefined
      }
    />
  );
}
