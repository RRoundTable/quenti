export const ToastWrapper: React.FC<React.PropsWithChildren> = ({
  children,
}) => {
  // Chakra UI v2 provides toast context through ChakraProvider
  // No additional wrapper needed
  return <>{children}</>;
};
