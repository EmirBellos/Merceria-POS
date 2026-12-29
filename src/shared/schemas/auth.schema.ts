import { z } from 'zod'

export const UserRoleSchema = z.enum(['OWNER', 'EMPLOYEE'])
export type UserRole = z.infer<typeof UserRoleSchema>

export const UsernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'El usuario debe tener al menos 3 caracteres.')
  .max(32, 'El usuario no puede exceder 32 caracteres.')
  .regex(
    /^[a-z0-9._-]+$/,
    'El usuario solo puede contener letras minúsculas, números, puntos, guiones y guion bajo.'
  )

export const DisplayNameSchema = z
  .string()
  .trim()
  .min(2, 'El nombre debe tener al menos 2 caracteres.')
  .max(80, 'El nombre no puede exceder 80 caracteres.')

export const OwnerPasswordSchema = z
  .string()
  .min(8, 'La contraseña de la Dueña debe tener al menos 8 caracteres.')
  .max(128, 'La contraseña no puede exceder 128 caracteres.')

export const EmployeePinSchema = z
  .string()
  .regex(/^\d{4,6}$/, 'El PIN de la empleada debe ser numérico de 4 a 6 dígitos.')

/**
 * Representación pública de un usuario (nunca incluye `credential_hash`).
 */
export const PublicUserSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  username: z.string(),
  role: UserRoleSchema,
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string()
})
export type PublicUser = z.infer<typeof PublicUserSchema>

export const AuthStatusResultSchema = z.object({
  needsSetup: z.boolean(),
  user: PublicUserSchema.nullable()
})
export type AuthStatusResult = z.infer<typeof AuthStatusResultSchema>

export const SetupOwnerInputSchema = z.object({
  name: DisplayNameSchema,
  username: UsernameSchema,
  password: OwnerPasswordSchema
})
export type SetupOwnerInput = z.infer<typeof SetupOwnerInputSchema>

export const LoginInputSchema = z.object({
  username: UsernameSchema,
  credential: z
    .string()
    .min(1, 'Ingresa tu contraseña o PIN.')
    .max(128, 'Credencial demasiado larga.')
})
export type LoginInput = z.infer<typeof LoginInputSchema>

export const CreateUserInputSchema = z
  .object({
    name: DisplayNameSchema,
    username: UsernameSchema,
    role: UserRoleSchema.default('EMPLOYEE'),
    credential: z.string().min(1, 'La credencial es obligatoria.').max(128)
  })
  .superRefine((data, ctx) => {
    if (data.role === 'EMPLOYEE') {
      const result = EmployeePinSchema.safeParse(data.credential)
      if (!result.success) {
        ctx.addIssue({
          code: 'custom',
          path: ['credential'],
          message: result.error.issues[0]?.message ?? 'PIN inválido.'
        })
      }
    } else {
      const result = OwnerPasswordSchema.safeParse(data.credential)
      if (!result.success) {
        ctx.addIssue({
          code: 'custom',
          path: ['credential'],
          message: result.error.issues[0]?.message ?? 'Contraseña inválida.'
        })
      }
    }
  })
export type CreateUserInput = z.infer<typeof CreateUserInputSchema>

export const ToggleUserActiveInputSchema = z.object({
  userId: z.number().int().positive('ID de usuario inválido.'),
  isActive: z.boolean()
})
export type ToggleUserActiveInput = z.infer<typeof ToggleUserActiveInputSchema>
