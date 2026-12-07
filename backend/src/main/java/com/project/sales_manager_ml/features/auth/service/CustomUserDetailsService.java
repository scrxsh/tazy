package com.project.sales_manager_ml.features.auth.service;

import com.project.sales_manager_ml.features.auth.model.UsuarioEntity;
import com.project.sales_manager_ml.features.auth.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final UsuarioRepository usuarioRepository;

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String login) throws UsernameNotFoundException {
        UsuarioEntity usuario = usuarioRepository.findByUsernameOrEmailIgnoreCase(login)
                .orElseThrow(() -> new UsernameNotFoundException("Usuario no encontrado: " + login));

        var authorities = usuario.getRoles().stream()
                .map(rol -> new SimpleGrantedAuthority("ROLE_" + rol.getNombre().name()))
                .toList();

        return User.builder()
                .username(usuario.getUsername())
                .password(usuario.getPasswordHash())
                .disabled(!usuario.isActivo())
                .accountLocked(usuario.isCuentaBloqueada())
                .authorities(authorities)
                .build();
    }
}
