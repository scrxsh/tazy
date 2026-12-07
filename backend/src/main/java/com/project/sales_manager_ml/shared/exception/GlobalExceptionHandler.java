package com.project.sales_manager_ml.shared.exception;

import jakarta.persistence.EntityNotFoundException;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.FieldError;
import org.springframework.validation.method.ParameterValidationResult;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;

import java.net.URI;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(AccessDeniedException.class)
    public void handleAccessDenied(AccessDeniedException ex) {
        throw ex;
    }

    @ExceptionHandler({BadCredentialsException.class, DisabledException.class, LockedException.class})
    public ResponseEntity<ProblemDetail> handleLoginFailure(
            AuthenticationException ex,
            HttpServletRequest request) {
        String detail = switch (ex) {
            case DisabledException ignored -> "La cuenta de usuario se encuentra desactivada";
            case LockedException ignored -> "La cuenta de usuario está bloqueada";
            default -> "Credenciales inválidas";
        };
        return buildProblem(
                HttpStatus.UNAUTHORIZED,
                "urn:tazy:error:unauthorized",
                "Unauthorized",
                detail,
                request
        );
    }

    @ExceptionHandler(AuthenticationException.class)
    public void handleAuthenticationException(AuthenticationException ex) {
        throw ex;
    }

    @ExceptionHandler(InvalidTokenException.class)
    public ResponseEntity<ProblemDetail> handleInvalidToken(
            InvalidTokenException ex,
            HttpServletRequest request) {
        return buildProblem(
                HttpStatus.UNAUTHORIZED,
                "urn:tazy:error:invalid-token",
                "Unauthorized",
                ex.getMessage(),
                request
        );
    }

    @ExceptionHandler({ResourceNotFoundException.class, EntityNotFoundException.class})
    public ResponseEntity<ProblemDetail> handleNotFound(
            RuntimeException ex,
            HttpServletRequest request) {
        return buildProblem(
                HttpStatus.NOT_FOUND,
                "urn:tazy:error:not-found",
                "Not Found",
                ex.getMessage(),
                request
        );
    }

    @ExceptionHandler({BusinessConflictException.class, DataIntegrityViolationException.class})
    public ResponseEntity<ProblemDetail> handleConflict(
            RuntimeException ex,
            HttpServletRequest request) {
        String detail = (ex instanceof DataIntegrityViolationException)
                ? "Conflicto de integridad con un registro existente"
                : ex.getMessage();
        return buildProblem(
                HttpStatus.CONFLICT,
                "urn:tazy:error:conflict",
                "Conflict",
                detail,
                request
        );
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ProblemDetail> handleValidationErrors(
            MethodArgumentNotValidException ex,
            HttpServletRequest request) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        for (FieldError fieldError : ex.getBindingResult().getFieldErrors()) {
            fieldErrors.putIfAbsent(
                    fieldError.getField(),
                    fieldError.getDefaultMessage() != null ? fieldError.getDefaultMessage() : "Valor inválido"
            );
        }
        ResponseEntity<ProblemDetail> response = buildProblem(
                HttpStatus.BAD_REQUEST,
                "urn:tazy:error:validation",
                "Validation Error",
                "Error de validación en los datos enviados",
                request
        );
        if (response.getBody() != null) {
            response.getBody().setProperty("errors", fieldErrors);
        }
        return response;
    }

    @ExceptionHandler(HandlerMethodValidationException.class)
    public ResponseEntity<ProblemDetail> handleHandlerMethodValidation(
            HandlerMethodValidationException ex,
            HttpServletRequest request) {
        Map<String, String> errors = new LinkedHashMap<>();
        for (ParameterValidationResult result : ex.getParameterValidationResults()) {
            String paramPrefix = result.getMethodParameter().getParameterName();
            String indexSuffix = result.getContainerIndex() != null ? "[" + result.getContainerIndex() + "]" : "";
            for (MessageSourceResolvable resolvable : result.getResolvableErrors()) {
                String key = (resolvable instanceof FieldError fieldError)
                        ? (paramPrefix != null ? paramPrefix : "item") + indexSuffix + "." + fieldError.getField()
                        : (paramPrefix != null ? paramPrefix : "param") + indexSuffix;
                String msg = resolvable.getDefaultMessage() != null ? resolvable.getDefaultMessage() : "Valor inválido";
                errors.putIfAbsent(key, msg);
            }
        }
        ResponseEntity<ProblemDetail> response = buildProblem(
                HttpStatus.BAD_REQUEST,
                "urn:tazy:error:validation",
                "Validation Error",
                "Error de validación en los datos enviados",
                request
        );
        if (response.getBody() != null) {
            response.getBody().setProperty("errors", errors);
        }
        return response;
    }

    @ExceptionHandler({
            BadRequestException.class,
            IllegalArgumentException.class,
            IllegalStateException.class
    })
    public ResponseEntity<ProblemDetail> handleBadRequest(
            RuntimeException ex,
            HttpServletRequest request) {
        HttpStatus status = (ex instanceof IllegalStateException)
                ? HttpStatus.CONFLICT
                : HttpStatus.BAD_REQUEST;
        return buildProblem(
                status,
                status == HttpStatus.CONFLICT ? "urn:tazy:error:conflict" : "urn:tazy:error:bad-request",
                status.getReasonPhrase(),
                ex.getMessage(),
                request
        );
    }

    @ExceptionHandler({
            HttpMessageNotReadableException.class,
            MethodArgumentTypeMismatchException.class,
            MissingServletRequestParameterException.class,
            MissingServletRequestPartException.class,
            MaxUploadSizeExceededException.class
    })
    public ResponseEntity<ProblemDetail> handleMalformedInput(
            Exception ex,
            HttpServletRequest request) {
        String detail = switch (ex) {
            case MethodArgumentTypeMismatchException mismatch -> "Parámetro inválido: " + mismatch.getName();
            case MissingServletRequestParameterException missing -> "Parámetro requerido faltante: " + missing.getParameterName();
            case MissingServletRequestPartException part -> "Parte multipart requerida faltante: " + part.getRequestPartName();
            case MaxUploadSizeExceededException ignored -> "El archivo supera el tamaño máximo permitido (5 MB)";
            default -> "El cuerpo o formato de la solicitud es inválido";
        };
        return buildProblem(
                HttpStatus.BAD_REQUEST,
                "urn:tazy:error:malformed-request",
                "Bad Request",
                detail,
                request
        );
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ProblemDetail> handleUnexpected(Exception ex, HttpServletRequest request) {
        log.error("Error interno no controlado en {}", request.getRequestURI(), ex);
        return buildProblem(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "urn:tazy:error:internal-error",
                "Internal Server Error",
                "Ocurrió un error interno inesperado",
                request
        );
    }

    private ResponseEntity<ProblemDetail> buildProblem(
            HttpStatus status,
            String typeUrn,
            String title,
            String detail,
            HttpServletRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setType(URI.create(typeUrn));
        problem.setTitle(title);
        problem.setInstance(URI.create(request.getRequestURI()));
        problem.setProperty("timestamp", Instant.now().toString());
        return ResponseEntity.status(status)
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
    }
}
