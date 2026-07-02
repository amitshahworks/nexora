import {
  useState,
} from "react";

import {
  Plus,
} from "lucide-react";

import {
  Button,
} from "@/components/ui/button";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import UserForm from "./UserForm";

import {
  useCreateUser,
} from "../hooks/useCreateUser";

import type {
  CreateUserFormData,
} from "../schemas/user.schema";

export default function AddUserDialog() {
  const [open, setOpen] =
    useState(false);

  const mutation =
    useCreateUser();

  const handleSubmit =
    async (
      data: CreateUserFormData
    ) => {
      await mutation.mutateAsync(
        data
      );

      setOpen(false);
    };

  return (
    <>
      <Button
        onClick={() =>
          setOpen(true)
        }
      >
        <Plus
          size={18}
          className="mr-2"
        />
        Add User
      </Button>

      <Dialog
        open={open}
        onOpenChange={
          setOpen
        }
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Create User
            </DialogTitle>
          </DialogHeader>

          <UserForm
            onSubmit={
              handleSubmit
            }
            loading={
              mutation.isPending
            }
          />
        </DialogContent>
      </Dialog>
    </>
  );
}