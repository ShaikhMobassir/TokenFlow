export type ProfileRole = 'student' | 'staff' | 'admin'

export type ProfileRecord = {
  id: string
  role?: ProfileRole | string
  full_name?: string | null
  department_id?: string | null
  avatar_url?: string | null
  year?: string | null
  branch?: string | null
  status?: string | null
  created_at?: string
}

export type DepartmentRecord = {
  id: string
  name: string
  location_zone?: string | null
  avg_service_minutes?: number | null
  is_active?: boolean
  created_at?: string
}

export type TokenRecord = {
  id: string
  student_id: string
  department_id: string
  daily_queue_number: number
  status?: string | null
  joined_at?: string | null
  profiles?: { full_name?: string | null } | null
  departments?: DepartmentRecord | null
}

export type FeedbackRecord = {
  id: string
  student_id: string
  department_id: string
  message: string
  status?: string | null
  reply_message?: string | null
  created_at: string
  departments?: { name?: string | null } | null
}

export type WaitCountMap = Record<string, number>
