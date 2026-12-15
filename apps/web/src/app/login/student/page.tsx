import React from 'react';
import { RoleLoginPortal } from '@/components/RoleLoginPortal';

export default function StudentLoginPage() {
  return (
    <RoleLoginPortal
      role="USER"
      title="Student & Applicant Login"
      subtitle="Browse courses, save favourites, apply to college programs, and track your application status."
      defaultEmail="user1@gmail.com"
      defaultPassword={process.env.NODE_ENV === 'development' ? 'user1@123' : ''}
      endpointPath="/auth/login/user"
      dashboardHref="/dashboard/student"
    />
  );
}

