import { getAllPages } from "../../utils/pagination";


interface UserPermissionResponse {
  id_user_permission: number;
  permissions: {
    id: number;
    name: string;
    code: string;
  };
  users: {
    name: string;
    phone_number: string;
  };
}

export const getUserPermissions = async (): Promise<
  UserPermissionResponse[]
> => {
  try {
    return await getAllPages<UserPermissionResponse>("/acl/user-permissions/");
  } catch (error) {
    console.error("خطا در دریافت مجوزهای کاربران:", error);
    throw error;
  }
};
