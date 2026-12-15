import React from 'react';
import { RoleLoginPortal } from '@/components/RoleLoginPortal';

export default function AdminLoginPage() {
  return (
    <RoleLoginPortal
      role="ADMIN"
      title="System Administrator Login"
      subtitle="Full platform authority: approve universities & colleges, moderate applications, inspect audit logs, and export CSV."
      defaultEmail="admin@edupool.com"
      defaultPassword={process.env.NODE_ENV === 'development' ? 'admin123' : ''}
      endpointPath="/auth/login/admin"
      dashboardHref="/dashboard/admin"
    />
  );
}

