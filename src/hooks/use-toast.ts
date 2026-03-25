export function useToast() {
  return {
    toast: (props: { title: string, description?: string, variant?: string }) => {
      // Simple fallback alert for notifications
      // In a real app we'd build a custom global state toaster
      if (typeof window !== 'undefined') {
        const prefix = props.variant === 'destructive' ? 'ERROR: ' : ''
        alert(`${prefix}${props.title}\n${props.description || ''}`)
      }
    }
  }
}
