import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { CircleAlert, Eye, EyeOff, Lock, LogIn, User } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../../../hooks/useAuth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

const Login = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [validationErrors, setValidationErrors] = useState<Record<string, string | null>>({})

  // Get the page user was trying to access
  const from = location.state?.from?.pathname || '/mplads/admin'

  // Email validation function
  const validateEmail = email => {
    const emailRegex =
      /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/

    if (!email) {
      return 'Email is required'
    }

    if (email.length > 254) {
      return 'Email is too long'
    }

    if (!emailRegex.test(email)) {
      return 'Please enter a valid email address'
    }

    // Check for common security issues
    if (email.includes('<') || email.includes('>') || email.includes('"') || email.includes("'")) {
      return 'Email contains invalid characters'
    }

    return null
  }

  // Password validation function
  const validatePassword = password => {
    if (!password) {
      return 'Password is required'
    }

    if (password.length < 3) {
      return 'Password is too short'
    }

    if (password.length > 128) {
      return 'Password is too long'
    }

    return null
  }

  const handleChange = e => {
    const { name, value } = e.target

    setFormData({
      ...formData,
      [name]: value,
    })

    // Clear validation error for this field when user starts typing
    if (validationErrors[name]) {
      setValidationErrors({
        ...validationErrors,
        [name]: null,
      })
    }
  }

  const handleSubmit = async e => {
    e.preventDefault()

    // Validate form fields
    const emailError = validateEmail(formData.email)
    const passwordError = validatePassword(formData.password)

    const errors = {
      email: emailError,
      password: passwordError,
    }

    setValidationErrors(errors)

    // If there are validation errors, don't submit
    if (emailError || passwordError) {
      if (emailError) {
        toast.error(emailError)
      } else if (passwordError) {
        toast.error(passwordError)
      }
      return
    }

    setIsLoading(true)

    try {
      const result = await login(formData.email.trim(), formData.password)

      if (result.success) {
        toast.success('Login successful!')
        navigate(from, { replace: true })
      } else {
        toast.error(result.message || 'Login failed')
      }
    } catch {
      toast.error('Login failed. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const errorClass = 'flex items-center gap-1.5 text-[0.8125rem] text-red-600'

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#667eea] to-[#764ba2] p-2 min-[481px]:p-4">
      <div className="w-full max-w-[420px] rounded-2xl bg-white px-6 py-8 shadow-[0_20px_40px_rgba(0,0,0,0.1)] duration-500 animate-in fade-in-0 slide-in-from-bottom-8 min-[481px]:p-10">
        <div className="mb-8 text-center">
          <h1 className="mb-2 text-[1.75rem] font-bold text-slate-800 min-[481px]:text-[2rem]">
            Admin Login
          </h1>
          <p className="text-base text-slate-500">Sign in to access the admin dashboard</p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <Label htmlFor="email" className="flex items-center gap-2 font-medium text-gray-700">
              <User className="h-4 w-4" aria-hidden="true" />
              Email Address
            </Label>
            <Input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="Enter your email"
              required
              autoComplete="email"
              className={validationErrors.email ? 'border-red-500' : ''}
              aria-invalid={!!validationErrors.email}
              aria-describedby={validationErrors.email ? 'email-error' : undefined}
            />
            {validationErrors.email && (
              <span id="email-error" className={errorClass}>
                <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                {validationErrors.email}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="password" className="flex items-center gap-2 font-medium text-gray-700">
              <Lock className="h-4 w-4" aria-hidden="true" />
              Password
            </Label>
            <div className="relative flex items-center">
              <Input
                type={showPassword ? 'text' : 'password'}
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Enter your password"
                required
                autoComplete="current-password"
                className={cn('w-full pr-11', validationErrors.password && 'border-red-500')}
                aria-invalid={!!validationErrors.password}
                aria-describedby={validationErrors.password ? 'password-error' : undefined}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0 text-slate-500"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            </div>
            {validationErrors.password && (
              <span id="password-error" className={errorClass}>
                <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                {validationErrors.password}
              </span>
            )}
          </div>

          <Button type="submit" className="w-full gap-2" disabled={isLoading}>
            {isLoading ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-transparent border-t-current"
                />
                Signing in...
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Sign In
              </>
            )}
          </Button>
        </form>

        <div className="mt-8 rounded-lg border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-800">
          <p className="mb-1 flex items-center justify-center gap-1.5 font-semibold">
            <Lock className="h-4 w-4" aria-hidden="true" />
            Secure admin access only
          </p>
          <p>This area is restricted to authorized administrators</p>
        </div>
      </div>
    </div>
  )
}

export default Login
