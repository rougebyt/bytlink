'use client'

import { useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Project } from '@/types'

type SetProjects = React.Dispatch<React.SetStateAction<Project[]>>

/**
 * Subscribes to realtime INSERT / UPDATE / DELETE events on the `projects`
 * table scoped to the authenticated user's `user_id`.
 *
 * On INSERT  — prepends the new project to the list (with a basic client join
 *              if the client object is already cached in the current list).
 * On UPDATE  — merges the updated fields into the matching project in state,
 *              preserving the already-joined `client` object.
 * On DELETE  — removes the project from state.
 *
 * Usage:
 *   useProjectsRealtime(setProjects)
 */
export function useProjectsRealtime(setProjects: SetProjects) {
  useEffect(() => {
    const supabase = createClient()

    const channel = supabase
      .channel('projects-realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'projects',
        },
        payload => {
          const newProject = payload.new as Project
          setProjects(prev => {
            // Avoid duplicates (e.g. if the optimistic update already added it)
            if (prev.some(p => p.id === newProject.id)) return prev
            // Try to find the client object from existing projects in state
            const client = prev.find(p => p.client_id === newProject.client_id)?.client
            return [{ ...newProject, client }, ...prev]
          })
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'projects',
        },
        payload => {
          const updated = payload.new as Project
          setProjects(prev =>
            prev.map(p =>
              p.id === updated.id
                ? { ...p, ...updated, client: p.client } // preserve joined client
                : p
            )
          )
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'projects',
        },
        payload => {
          const deleted = payload.old as Pick<Project, 'id'>
          setProjects(prev => prev.filter(p => p.id !== deleted.id))
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [setProjects])
}