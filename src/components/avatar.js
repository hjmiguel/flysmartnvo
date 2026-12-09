// Import useState hook for managing component state
import { useState } from 'react';

// Import PropTypes for type checking and ensuring correct prop usage
import PropTypes from 'prop-types';

// Material-UI imports for layout components
import { Box } from '@mui/material'; // Provides a flexible container for layout

// Next.js Image component for optimized image rendering
import Image from 'next/image';

export default function BlurImageAvatar({ ...props }) {
  const [isLoading, setLoading] = useState(true);

  return (
    <Box
      sx={{
        position: 'relative',
        height: 40,
        width: 40,
        borderRadius: '50px',
        ...props,
      }}>
      <Image
        {...props}
        src={props.src}
        alt={props.alt}
        style={{
          borderRadius: '50px',
          ...(isLoading
            ? {
                filter: 'blur(15px)',
              }
            : {
                filter: 'blur(0px)',
              }),
        }}
        onLoad={() => setLoading(false)}
        priority
      />
    </Box>
  );
}
BlurImageAvatar.propTypes = {
  src: PropTypes.string.isRequired,
  alt: PropTypes.string.isRequired,
};
