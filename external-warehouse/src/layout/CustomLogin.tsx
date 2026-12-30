import {
    Typography,
    Box,
} from '@mui/material';

import { LoginSx } from '../styles/loginSx';
import P001 from '../view/login/P001';
import ThemeToggle from './ThemeToggel';

const CustomLoginPage = () => {

    return(
    <Box sx={LoginSx.loginPageSx}> 
    <div style={{display: 'none'}}><ThemeToggle></ThemeToggle></div>
        <P001></P001>
    </Box>
        
)}

export default CustomLoginPage;