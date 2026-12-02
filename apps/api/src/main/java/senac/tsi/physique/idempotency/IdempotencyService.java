package senac.tsi.physique.idempotency;

import org.springframework.stereotype.Service;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import senac.tsi.physique.entities.IdempotencyRecord;
import senac.tsi.physique.repositories.IdempotencyRecordRepository;

import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.concurrent.locks.ReentrantLock;
import java.util.stream.IntStream;

@Service
public class IdempotencyService {

    private static final String IDEMPOTENCY_KEY_HEADER = "Idempotency-Key";
    private static final String LEGACY_IDEMPOTENCY_KEY_HEADER = "X-Idempotency-Key";
    private static final int EXPIRATION_HOURS = 24;

    private final IdempotencyRecordRepository idempotencyRecordRepository;
    private final ReentrantLock[] localLocks = IntStream.range(0, 256).mapToObj(i -> new ReentrantLock()).toArray(ReentrantLock[]::new);
    private final TransactionTemplate transactions;

    public IdempotencyService(IdempotencyRecordRepository idempotencyRecordRepository, PlatformTransactionManager manager) {
        this.idempotencyRecordRepository = idempotencyRecordRepository;
        this.transactions = new TransactionTemplate(manager);
        this.transactions.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        // Empty scoped lookups must not hold InnoDB gap locks while reserving different operations.
        this.transactions.setIsolationLevel(TransactionDefinition.ISOLATION_READ_COMMITTED);
    }

    public String extractIdempotencyKey(HttpServletRequest request) {
        String primaryHeader = request.getHeader(IDEMPOTENCY_KEY_HEADER);
        if (StringUtils.hasText(primaryHeader)) {
            return primaryHeader.trim();
        }

        String legacyHeader = request.getHeader(LEGACY_IDEMPOTENCY_KEY_HEADER);
        if (StringUtils.hasText(legacyHeader)) {
            return legacyHeader.trim();
        }

        return null;
    }

    public IdempotencyDecision evaluate(String idempotencyKey,
                                        String httpMethod,
                                        String requestPath,
                                        String userIdentifier,
                                        String requestHash) {
        String scopeKey = buildScopeKey(idempotencyKey, httpMethod, requestPath, userIdentifier);
        ReentrantLock lock = localLocks[Math.floorMod(scopeKey.hashCode(), localLocks.length)];
        lock.lock();
        try {
            // Keep the local lock until the reservation transaction has actually committed.
            return transactions.execute(status -> evaluateReserved(idempotencyKey, httpMethod, requestPath, userIdentifier, requestHash));
        } catch (DataIntegrityViolationException collision) {
            // Another application instance may have won the database unique constraint.
            return transactions.execute(status -> idempotencyRecordRepository
                    .findScopedRecordForUpdate(idempotencyKey, httpMethod, requestPath, userIdentifier)
                    .map(record -> decideExisting(record, requestHash))
                    .orElseThrow(() -> collision));
        } finally {
            lock.unlock();
        }
    }

    private IdempotencyDecision evaluateReserved(String idempotencyKey, String httpMethod, String requestPath,
                                             String userIdentifier, String requestHash) {
        Optional<IdempotencyRecord> existingRecord = idempotencyRecordRepository
                .findScopedRecordForUpdate(idempotencyKey, httpMethod, requestPath, userIdentifier);

        if (existingRecord.isEmpty()) {
            IdempotencyRecord record = new IdempotencyRecord();
            record.setIdempotencyKey(idempotencyKey);
            record.setHttpMethod(httpMethod);
            record.setRequestPath(requestPath);
            record.setUserIdentifier(userIdentifier);
            record.setRequestHash(requestHash);
            record.setStatus(IdempotencyStatus.PROCESSING);
            record.setExpiresAt(LocalDateTime.now().plusHours(EXPIRATION_HOURS));
            record = idempotencyRecordRepository.saveAndFlush(record);
            return IdempotencyDecision.proceed(record.getId());
        }

        return decideExisting(existingRecord.get(), requestHash);
    }

    private IdempotencyDecision decideExisting(IdempotencyRecord record, String requestHash) {
        if (!record.getRequestHash().equals(requestHash)) {
            return IdempotencyDecision.payloadMismatch();
        }

        if (record.getStatus() == IdempotencyStatus.PROCESSING) {
            return IdempotencyDecision.processing();
        }

        if (record.getStatus() == IdempotencyStatus.FAILED) {
            return IdempotencyDecision.failed();
        }

        return IdempotencyDecision.replay(record.getResponseStatus(), record.getResponseBody());
    }

    @Transactional
    public void markCompleted(Long recordId, int responseStatus, String responseBody) {
        IdempotencyRecord record = idempotencyRecordRepository.findById(recordId)
                .orElseThrow(() -> new IllegalStateException("Idempotency record not found: " + recordId));

        record.setResponseStatus(responseStatus);
        record.setResponseBody(responseBody);
        record.setStatus(IdempotencyStatus.COMPLETED);
        idempotencyRecordRepository.save(record);
    }

    @Transactional
    public void markFailed(Long recordId) {
        IdempotencyRecord record = idempotencyRecordRepository.findById(recordId)
                .orElseThrow(() -> new IllegalStateException("Idempotency record not found: " + recordId));

        record.setStatus(IdempotencyStatus.FAILED);
        idempotencyRecordRepository.save(record);
    }

    private String buildScopeKey(String idempotencyKey, String httpMethod, String requestPath, String userIdentifier) {
        return idempotencyKey + "|" + httpMethod + "|" + requestPath + "|" + userIdentifier;
    }
}
