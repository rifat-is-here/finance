export const getContextMenuPosition = (e, menuHeight = 220, menuWidth = 200) => {
    let x = e.clientX;
    let y = e.clientY;
    
    // Jika terlalu mepet bawah, munculkan menu DI ATAS kursor
    if (window.innerHeight - y < menuHeight) {
        y = y - menuHeight;
    }
    
    // Jika terlalu mepet kanan, munculkan menu DI KIRI kursor
    if (window.innerWidth - x < menuWidth) {
        x = x - menuWidth;
    }
    
    return { x, y };
};
